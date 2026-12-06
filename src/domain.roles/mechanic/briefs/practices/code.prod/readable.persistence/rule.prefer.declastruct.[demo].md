# .brief.demo = declastruct pattern, implemented for the stripe sdk

Use the declastruct pattern whenever we need to construct and control remote resources. Each remote resource is considered a structure that we declaratively control, via idempotent get+set semantics.

> **note on `cast*`:** the code below is adapted from published external source (`ehmpathy/declastruct-stripe-sdk`), which used the now-**deprecated** `cast*` prefix. it has been updated here to the canonical `as*` prefix (e.g. `asDeclaredStripeCustomer`, or `as$Noun1From$Noun2` when the source matters). see `rule.require.get-set-gen-verbs`. the ref links point to the original commits, which still show the `cast*` names.

> **note on error classes:** the code below uses `MalfunctionError` (server-must-fix, exit 1) and `ConstraintError` (caller-must-fix, exit 2), the canonical error classes. see `rule.require.failloud`.


### 1. first, declare the entities we wish to construct

declare them as explicit domain-objects

most importantly, we must understand
- the unique, natural key upon which we can drive idempotency
- the primary, artificial key upon which we can reference the resource with in foreign keys with other entities

ref: https://github.com/ehmpathy/declastruct-stripe-sdk/blob/1f9e2ecefb46028f75348aed8a5f9e3528eb5c1e/src/domain/objects/DeclaredStripeCustomer.ts

```ts
import { DomainEntity, DomainLiteral } from 'domain-objects';

/**
 * .what = a declarative structure which represents a Stripe Customer
 */
export interface DeclaredStripeCustomer {
  /**
   * the public stripe customer id of this customer
   */
  id?: string;

  /**
   * the email address of the customer
   *
   * note
   * - stripe does not enforce this to be a unique key
   * - however, to create a pit-of-success, this is used as the unique key with declastruct, since it is the only non-id field that we can search on
   */
  email: string;

  /**
   * then name of the customer, if set
   */
  name: null | string;

  /**
   * a description of the customer, if set
   */
  description: null | string;

  /**
   * then phone of the customer, if set
   */
  phone: null | string;

  /**
   * metadata that the customer was tagged with
   */
  metadata: null | Record<string, string>;
}

export class DeclaredStripeCustomer
  extends DomainEntity<DeclaredStripeCustomer>
  implements DeclaredStripeCustomer
{
  public static primary = ['id'] as const;
  public static unique = ['email'] as const;
  public static nested = {
    metadata: DomainLiteral,
  };
}
```


### 2. next, declare how to translate from the sdk's shape to our declared shape

declare how to translate from the sdk's shape to our declared shape

why? because its rare that the simplest way to represent a domain-entity is the way that the api has represented it, due to backwards compat && practice differences

our objective is
- make things as simple and intuitive to understand
- provide a pit of success

therefore, we always cast into our own representation, to give ourselves the flexibility to speak more clearly about entities

additionally, this enables us to cast them into `domain-object` instances, which give us explicit declarations of the distinct objects and domain-driven features like references

ref: https://github.com/ehmpathy/declastruct-stripe-sdk/blob/1f9e2ecefb46028f75348aed8a5f9e3528eb5c1e/src/logic/cast/castToDeclaredStripeCustomer.ts
```ts
import { MalfunctionError } from 'helpful-errors';
import Stripe from 'stripe';
import { HasMetadata, omit } from 'type-fns';

import { DeclaredStripeCustomer } from '../../domain/objects/DeclaredStripeCustomer';

export const asDeclaredStripeCustomer = (
  input: Stripe.Customer,
): HasMetadata<DeclaredStripeCustomer> => {
  return new DeclaredStripeCustomer({
    id: input.id,
    email:
      input.email ??
      MalfunctionError.throw(
        'no email found for customer. not a valid declared stripe customer',
        { input },
      ),
    description: input.description ?? null,
    name: input.name ?? null,
    phone: input.phone ?? null,
    metadata: (() => {
      const obj = input.metadata ? omit(input.metadata, ['exid']) : {};
      if (Object.keys(obj).length === 0) return null;
      return obj;
    })(),
  }) as HasMetadata<DeclaredStripeCustomer>;
};

```


### 3. next, declare how to get the resource from the remote repository

support get.by.unique, get.by.primary, and get.by.ref

ref: https://github.com/ehmpathy/declastruct-stripe-sdk/blob/1f9e2ecefb46028f75348aed8a5f9e3528eb5c1e/src/logic/customer/getCustomer.ts
```ts
import { Ref, RefByPrimary, RefByUnique, isUniqueKeyRef } from 'domain-objects';
import { ConstraintError, MalfunctionError } from 'helpful-errors';
import { HasMetadata, PickOne } from 'type-fns';
import { VisualogicContext } from 'visualogic';

import { StripeApiContext } from '../../domain/constants';
import { DeclaredStripeCustomer } from '../../domain/objects/DeclaredStripeCustomer';
import { asDeclaredStripeCustomer } from '../cast/asDeclaredStripeCustomer';

/**
 * .what = gets a customer from stripe
 */
export const getCustomer = async (
  input: {
    by: PickOne<{
      primary: RefByPrimary<typeof DeclaredStripeCustomer>;
      unique: RefByUnique<typeof DeclaredStripeCustomer>;
      ref: Ref<typeof DeclaredStripeCustomer>;
    }>;
  },
  context: StripeApiContext & VisualogicContext,
): Promise<HasMetadata<DeclaredStripeCustomer> | null> => {
  // handle by ref
  if (input.by.ref)
    return isUniqueKeyRef({ of: DeclaredStripeCustomer })(input.by.ref)
      ? getCustomer({ by: { unique: input.by.ref } }, context)
      : getCustomer({ by: { primary: input.by.ref } }, context);

  // handle get by id
  if (input.by.primary) {
    try {
      const customer = await context.stripe.customers.retrieve(
        input.by.primary.id,
      );
      if (customer.deleted) return null;
      return asDeclaredStripeCustomer(customer);
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      if (error.message.includes('No such customer')) return null; // handle "null" responses without an error
      throw error;
    }
  }

  // handle get by email
  if (input.by.unique) {
    const {
      data: [customer, ...otherCustomers],
    } = await context.stripe.customers.list({
      email: input.by.unique.email,
    });
    if (otherCustomers.length)
      throw new ConstraintError('more than one customer for this email', {
        input,
        customers: [customer, ...otherCustomers],
      });
    if (!customer) return null;
    return asDeclaredStripeCustomer(customer);
  }

  // otherwise, unexpected input
  throw new MalfunctionError('invalid input', { input });
};
```

and dont forget the tests!

ref: https://github.com/ehmpathy/declastruct-stripe-sdk/blob/1f9e2ecefb46028f75348aed8a5f9e3528eb5c1e/src/logic/customer/getCustomer.integration.test.ts
```ts
import { given, then, when, useBeforeAll } from 'test-fns';
import { HasMetadata } from 'type-fns';
import { getUuid } from 'uuid-fns';

import { getStripeCredentials } from '../../__test_assets__/getStripeCredentials';
import { DeclaredStripeCustomer } from '../../domain/objects/DeclaredStripeCustomer';
import { getStripe } from '../auth/getStripe';
import { getCustomer } from './getCustomer';
import { setCustomer } from './setCustomer';

describe('getCustomer', () => {
  given('a by.primary', () => {
    when('the customer does not exist', () => {
      const stripeCustomerId = getUuid();

      then('we should get null', async () => {
        const customer = await getCustomer(
          { by: { primary: { id: stripeCustomerId } } },
          { stripe: await getStripe(getStripeCredentials()), log: console },
        );
        expect(customer).toEqual(null);
      });
    });

    when('the customer does exist', () => {
      const customerFound: HasMetadata<DeclaredStripeCustomer> = useBeforeAll(
        async () =>
          await setCustomer(
            {
              findsert: {
                email: 'svc-protools@ahbode.dev',
                name: 'svc-protools.test',
                description: 'test',
                metadata: null,
                phone: null,
              },
            },
            { stripe: await getStripe(getStripeCredentials()), log: console },
          ),
      );

      when('we attempt to get the customer', () => {
        then('we should get null', async () => {
          const customer = await getCustomer(
            { by: { primary: { id: customerFound.id } } },
            { stripe: await getStripe(getStripeCredentials()), log: console },
          );
          expect(customer?.id).toEqual(customerFound.id);
        });
      });
    });
  });
});
```

### 4. last, declare how to set the resource into the remote repository

support set via both set.findsert and set.upsert idempotent operations

ref: https://github.com/ehmpathy/declastruct-stripe-sdk/blob/1f9e2ecefb46028f75348aed8a5f9e3528eb5c1e/src/logic/customer/setCustomer.ts

```ts
import { serialize } from 'domain-objects';
import { toHashSha256Sync } from 'hash-fns';
import { MalfunctionError } from 'helpful-errors';
import { HasMetadata, PickOne } from 'type-fns';
import {
  getResourceNameFromFileName,
  VisualogicContext,
  withLogTrail,
} from 'visualogic';

import { StripeApiContext } from '../../domain/constants';
import { DeclaredStripeCustomer } from '../../domain/objects/DeclaredStripeCustomer';
import { asDeclaredStripeCustomer } from '../cast/asDeclaredStripeCustomer';
import { getCustomer } from './getCustomer';

export const setCustomer = withLogTrail(
  async (
    input: PickOne<{
      findsert: DeclaredStripeCustomer;
      upsert: DeclaredStripeCustomer;
    }>,
    context: StripeApiContext & VisualogicContext,
  ): Promise<HasMetadata<DeclaredStripeCustomer>> => {
    // lookup the customer
    const customerFound = await getCustomer(
      {
        by: {
          unique: {
            email:
              input.findsert?.email ??
              input.upsert?.email ??
              MalfunctionError.throw('no email in input', { input }),
          },
        },
      },
      context,
    );

    // sanity check that if the customer exists, their id matches the user's expectations, if any
    const stripeCustomerIdExpected = input.findsert?.id || input.upsert?.id;
    if (
      customerFound &&
      stripeCustomerIdExpected &&
      stripeCustomerIdExpected !== customerFound.id
    )
      throw new MalfunctionError(
        'asked to setCustomer with a .primary=id which does not match the .unique=email',
        {
          stripeCustomerIdExpected,
          stripeCustomerIdFound: customerFound.id,
          customerFound,
        },
      );

    // if the customer was found, then handle that
    if (customerFound) {
      // if asked to findsert, then we can return it now
      if (input.findsert) return customerFound;

      // if asked to upsert, then we can update it now
      if (input.upsert)
        return asDeclaredStripeCustomer(
          await context.stripe.customers.update(customerFound.id, {
            name: input.upsert.name ?? undefined,
            description: input.upsert.description ?? undefined,
            phone: input.upsert.phone ?? undefined,
            metadata: input.upsert.metadata ?? undefined,
          }),
        );
    }

    // otherwise, create the customer
    const customerDesired: DeclaredStripeCustomer =
      input.upsert ?? input.findsert;
    const customerCreated = await context.stripe.customers.create(
      {
        email: customerDesired.email,
        name: customerDesired.name ?? undefined,
        description: customerDesired.description ?? undefined,
        phone: customerDesired.phone ?? undefined,
        metadata: customerDesired.metadata ?? undefined,
      },
      {
        idempotencyKey: toHashSha256Sync(
          [
            // stage, // todo: pull stage from context.environment
            'v1.0.0',
            serialize({ ...customerDesired }),
          ].join(';'),
        ),
      },
    );
    return asDeclaredStripeCustomer(customerCreated);
  },
  { name: getResourceNameFromFileName(__filename) },
);
```


and of course, the tests

ref: https://github.com/ehmpathy/declastruct-stripe-sdk/blob/1f9e2ecefb46028f75348aed8a5f9e3528eb5c1e/src/logic/customer/setCustomer.integration.test.ts
```ts
import { given, then, useBeforeAll, when } from 'test-fns';
import { getUuid } from 'uuid-fns';

import { getStripeCredentials } from '../../__test_assets__/getStripeCredentials';
import { getStripe } from '../auth/getStripe';
import { setCustomer } from './setCustomer';

const log = console;

describe('setCustomer', () => {
  given('a .findsert', () => {
    when('the customer does not exist yet', () => {
      const email = `svc-protools.test.${getUuid()}@ahbode.dev`; // random uuid => new customer

      then('we should create it', async () => {
        const customer = await setCustomer(
          {
            findsert: {
              email,
              name: 'svc-protools.test',
              description: 'test',
              metadata: null,
              phone: null,
            },
          },
          { stripe: await getStripe(getStripeCredentials()), log },
        );
        console.log(customer);
        expect(customer.id).toContain('cus_');
      });
    });

    when('the customer already exists', () => {
      const email = `svc-protools.test.${getUuid()}@ahbode.dev`; // random uuid => new customer
      const customerBefore = useBeforeAll(
        async () =>
          await setCustomer(
            {
              findsert: {
                email,
                name: 'svc-protools.test',
                description: 'test',
                metadata: null,
                phone: null,
              },
            },
            { stripe: await getStripe(getStripeCredentials()), log },
          ),
      );

      then('it should not update the customers attributes', async () => {
        const customerAfter = await setCustomer(
          {
            findsert: {
              email,
              name: 'new name',
              description: 'test',
              metadata: null,
              phone: null,
            },
          },
          { stripe: await getStripe(getStripeCredentials()), log },
        );
        expect(customerAfter.name).not.toEqual('new name');
        expect(customerAfter.name).toEqual(customerBefore.name);
      });
    });
  });
  given('a .upsert', () => {
    when('the customer does not exist yet', () => {
      const email = `svc-protools.test.${getUuid()}@ahbode.dev`; // random uuid => new customer

      then('we should create it', async () => {
        const customer = await setCustomer(
          {
            upsert: {
              email,
              name: 'svc-protools.test',
              description: 'test',
              metadata: null,
              phone: null,
            },
          },
          { stripe: await getStripe(getStripeCredentials()), log },
        );
        console.log(customer);
        expect(customer.id).toContain('cus_');
      });
    });

    when('the customer already exists', () => {
      const email = `svc-protools.test.${getUuid()}@ahbode.dev`; // random uuid => new customer
      const customerBefore = useBeforeAll(
        async () =>
          await setCustomer(
            {
              upsert: {
                email,
                name: 'svc-protools.test',
                description: 'test',
                metadata: null,
                phone: null,
              },
            },
            { stripe: await getStripe(getStripeCredentials()), log },
          ),
      );

      then('it should update the customers attributes', async () => {
        const customerAfter = await setCustomer(
          {
            upsert: {
              email,
              name: 'new name',
              description: 'test',
              metadata: null,
              phone: null,
            },
          },
          { stripe: await getStripe(getStripeCredentials()), log },
        );
        expect(customerAfter.name).toEqual('new name');
        expect(customerAfter.name).not.toEqual(customerBefore.name);
      });
    });
  });
});
```

## .see also

- `define.structural-idempotency` (architect) — why: a declastruct interface makes a remote resource idempotent by shape, so every caller inherits it. it applies to every remote resource we control: infra provision (`declastruct-aws`, `declastruct-cloudflare`, `declastruct-github`) and sdks alike (`declastruct-stripe-sdk`)
- `philosophy.declarative-converges-imperative-escalates.[philosophy]` · `rule.require.declarative-convergence` (architect) — a declastruct `set` is a declared end, so it converges; a raw sdk `create` is a step, so it escalates
- `catalog.of=pattern.transaction.bound=contract.trait=idempotency.pattern=idempotency-key` (architect) — the hash of the desired shape, sent on each create, is this member's key

