#!/usr/bin/env npx tsx

/**
 * .what = cluster semantically similar kernels via brain
 * .why = word-based jaccard fails on synonyms and rephrases — brain understands semantics
 *
 * example:
 * - "dependency injection via context" and "pass dependencies through context parameter"
 * - word jaccard: low overlap (different words)
 * - brain: same concept (high semantic similarity)
 *
 * cache: results cached to .rhachet/bhrain/cache/cluster/
 * - cache key = kernels hash + brainSlug + attempt
 * - use force=true to bypass cache
 */

import { createHash } from 'crypto';
import { existsSync } from 'fs';
import * as path from 'path';
import { genContextBrain } from 'rhachet';
import { createCache } from 'simple-on-disk-cache';
import { withSimpleCacheAsync } from 'with-simple-cache';
import { withRetry, withTimeout } from 'wrapper-fns';
import { z } from 'zod';

import { getAllBrainAtoms } from '@src/domain.operations/brain/getAllBrainAtoms';

import type { ConceptKernel } from './extractKernels';

/**
 * .what = find git repo root directory (sync)
 * .why = cache setup needs sync resolution at module load time
 */
const getGitRepoRootSync = (from: string): string => {
  let dir = from;
  while (dir !== '/') {
    if (existsSync(path.join(dir, '.git'))) return dir;
    dir = path.dirname(dir);
  }
  return from;
};

// setup on-disk cache for cluster results
const CACHE_DIR = path.join(
  getGitRepoRootSync(__dirname),
  '.rhachet',
  'bhrain',
  'cache',
  'cluster',
);
const clusterCache = createCache({
  directory: { local: { path: CACHE_DIR } },
});

/**
 * .what = a cluster of semantically similar kernels
 * .why = group kernels that express the same concept in different words
 */
export interface KernelCluster {
  representative: ConceptKernel;
  members: ConceptKernel[];
  memberCount: number;
}

/**
 * .what = result of brain-driven cluster operation
 * .why = structured output for downstream process
 */
export interface ClusterResult {
  clusters: KernelCluster[];
  clusterCount: number;
  rationale: string;
}

/**
 * .what = schema for brain cluster output
 * .why = structured output for reliable json parse
 */
const clusterSchema = z.object({
  clusters: z
    .array(
      z.object({
        representativeId: z
          .string()
          .describe(
            'id of the kernel that best represents this cluster (most clear/complete)',
          ),
        memberIds: z
          .array(z.string())
          .describe(
            'ids of all kernels in this cluster (representative included)',
          ),
      }),
    )
    .describe('clusters of semantically equivalent kernels'),
  rationale: z
    .string()
    .describe('brief explanation of how clusters were formed'),
});

/**
 * .what = generate cache key from cluster inputs
 * .why = kernels hash ensures cache auto-invalidates when kernels change
 */
const genClusterCacheKey = (input: {
  kernels: ConceptKernel[];
  brainSlug: string;
  attempt?: number;
}): string => {
  // serialize kernels deterministically (sorted by id)
  const sortedKernels = [...input.kernels].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  const hash = createHash('sha256')
    .update(JSON.stringify(sortedKernels))
    .update(input.brainSlug)
    .update(String(input.attempt ?? 0))
    .digest('hex')
    .slice(0, 24);
  return `cluster-${hash}`;
};

/**
 * .what = core cluster logic (internal, wrapped with cache)
 * .why = enables on-disk cache wrapper
 */
const _clusterKernels = async (input: {
  kernels: ConceptKernel[];
  brainSlug: string;
  attempt?: number;
  force?: boolean;
}): Promise<ClusterResult> => {
  // handle empty or single kernel
  if (input.kernels.length === 0) {
    return {
      clusters: [],
      clusterCount: 0,
      rationale: 'no kernels to cluster',
    };
  }

  if (input.kernels.length === 1) {
    return {
      clusters: [
        {
          representative: input.kernels[0]!,
          members: [input.kernels[0]!],
          memberCount: 1,
        },
      ],
      clusterCount: 1,
      rationale: 'single kernel forms its own cluster',
    };
  }

  // build brain — creds wires context['brain.supplier.*'] internally, so the
  // chosen brain package's genBrainAtom can fetch its api key at ask() time.
  // env: 'test' under jest (keyrack auto-unlocks 'test' creds), 'prep' else —
  // mirrors rhachet-roles-bhrain's genReviewBrainSupply.ts convention.
  // atoms supplied explicitly (not discovered): jest reports `available brains
  // (none)` in discovery mode, so choice fails before any api call.
  const contextBrain = await genContextBrain({
    brains: { atoms: getAllBrainAtoms() },
    choice: { atom: input.brainSlug },
    creds: {
      keyrack: {
        owner: 'ehmpath',
        env: process.env.NODE_ENV === 'test' ? 'test' : 'prep',
      },
    },
  });

  // format kernels for prompt
  const kernelList = input.kernels
    .map((k) => `- [${k.id}] ${k.concept}`)
    .join('\n');

  const prompt = `cluster these kernels by semantic equivalence.

rules:
- two kernels are in the same cluster if they express the SAME core concept
- rephrased versions of the same idea belong together
- synonyms and alternative wordings belong together
- distinct but related concepts are DIFFERENT clusters
- each kernel appears in exactly one cluster
- choose the clearest/most complete kernel as representative
- use the exact id shown in brackets for each kernel

kernels:
${kernelList}`;

  // ask brain to cluster; a hung host times out, and one retry routes to another
  const { output } = await withRetry(
    withTimeout(
      async () =>
        contextBrain.brain.choice.ask({
          role: { briefs: [] },
          prompt,
          schema: { output: clusterSchema },
        }),
      { threshold: { seconds: 60 } },
    ),
  )();

  // build kernel map for lookup (exact id and suffix fallback)
  const kernelMap = new Map(input.kernels.map((k) => [k.id, k]));

  // fallback: find kernel by suffix match when exact match fails
  const findKernel = (id: string): ConceptKernel | undefined => {
    // exact match first
    const exact = kernelMap.get(id);
    if (exact) return exact;

    // fallback: check if any kernel id ends with this id
    for (const kernel of input.kernels) {
      if (kernel.id.endsWith(`_${id}`) || kernel.id === id) {
        return kernel;
      }
    }

    return undefined;
  };

  // convert brain output to ClusterResult
  const clusters: KernelCluster[] = [];

  for (const brainCluster of output.clusters) {
    const representative = findKernel(brainCluster.representativeId);
    if (!representative) continue;

    const members = brainCluster.memberIds
      .map((id) => findKernel(id))
      .filter((k): k is ConceptKernel => k !== undefined);

    clusters.push({
      representative,
      members,
      memberCount: members.length,
    });
  }

  return {
    clusters,
    clusterCount: clusters.length,
    rationale: output.rationale,
  };
};

/**
 * .what = cluster semantically similar kernels via brain (cached)
 * .why = brain understands semantic equivalence beyond word overlap
 *
 * note: cache key includes kernels hash + brainSlug + attempt
 *       - attempt is used for parallel runs
 *       - use force=true to bypass cache lookup
 */
export const clusterKernels = withSimpleCacheAsync(_clusterKernels, {
  cache: clusterCache,
  deserialize: { value: (cached: string) => JSON.parse(cached) },
  serialize: {
    value: (output) => JSON.stringify(output),
    key: (input) =>
      genClusterCacheKey({
        kernels: input.kernels,
        brainSlug: input.brainSlug,
        attempt: input.attempt,
      }),
    // the on-disk cache stores strings; serialize the output so a read returns the object
    value: (output) => JSON.stringify(output),
  },
  deserialize: {
    value: (cached) => JSON.parse(cached),
  },
  bypass: {
    get: (input) => input.force === true,
  },
});

/**
 * .what = merge kernel lists and cluster via brain
 * .why = consensus mode collects kernels from N runs, then clusters to find agreement
 */
export const mergeAndClusterKernels = async (input: {
  kernelSets: ConceptKernel[][];
  brainSlug: string;
}): Promise<ClusterResult & { sourceSetCount: number }> => {
  const sourceSetCount = input.kernelSets.length;

  // flatten all kernels with unique ids
  const allKernels: ConceptKernel[] = [];
  input.kernelSets.forEach((set, setIndex) => {
    set.forEach((kernel) => {
      allKernels.push({
        ...kernel,
        // prefix id to avoid collisions across sets
        id: `s${setIndex}_${kernel.id}`,
      });
    });
  });

  // cluster via brain
  const result = await clusterKernels({
    kernels: allKernels,
    brainSlug: input.brainSlug,
  });

  return {
    ...result,
    sourceSetCount,
  };
};
