import Redis from 'ioredis';
import { PoolClients, RedisClients } from './types';
import { RedisPool, RedisPoolOptions } from '.';

// temp. connection vars
const redisConfig = {
  host: '127.0.0.1',
  port: 6379,
};

type Opts = Partial<RedisPoolOptions> & {
  clientId?: string;
};
type RedisPoolClient = Redis & {
  release: () => Promise<void>;
};

class Clients {
  public pools: PoolClients = {};
  public redisClients: RedisClients = {};

  private getPoolByClientId(clientId: string): RedisPool | null {
    return this.pools[clientId] || null;
  }

  private getClientPool(
    clientId: string,
    opts?: Partial<RedisPoolOptions>,
  ): RedisPool {
    const pool = this.getPoolByClientId(clientId);

    return pool || this.addClientPool(clientId, opts);
  }

  private addClientPool(
    clientId: string,
    opts?: Partial<RedisPoolOptions>,
  ): RedisPool {
    if (typeof opts === 'undefined') {
      throw new Error(
        `You must provide connection options to provision a new client`
      );
    }

    const pool = new RedisPool(opts);
    this.pools[clientId] = pool;
    return pool;
  }

  private async connectClient(clientId: string): Promise<Redis> {
    return this.pools[clientId].getConnection()
      .then((client) => {
        this.redisClients[clientId] = client;
        return client;
      })
    ;
  }

  private async getRedisClient(clientId: string): Promise<Redis> {
    const client = this.redisClients[clientId] ||
      await this.connectClient(clientId);

    return client;
  }

  public async getClient(
    clientId: string,
    opts?: Partial<RedisPoolOptions>,
  ): Promise<Redis> {
    /**
     * Make sure client pool is initialized
     */
    this.getClientPool(clientId, opts);

    return this.getRedisClient(clientId);
  }

  public async client(
    clientId: string,
    opts?: Partial<RedisPoolOptions>,
  ): Promise<RedisPoolClient> {
    const pool = this.getClientPool(clientId, opts);
    const client = await this.getRedisClient(clientId)
    const release = () => pool.release(client);

    return { ...client, release } as RedisPoolClient;
  }

  public async defaultClient(
    opts?: Partial<RedisPoolOptions>,
  ): Promise<RedisPoolClient> {
    return this.client('default', opts);
  }

  public async disconnectClient(clientId: string): Promise<void> {
    try {
      const pool = this.pools[clientId];
      const client = this.redisClients[clientId];

      if (client && pool) {
        pool.disconnect(client);
      } else {
        throw new Error(
          `Unable to find Redis client and pool for clientId ${clientId}`
        );
      }
    } catch (err) {
      console.error(err);
    }
  }
}

const clients = new Clients();

type XlientArgs = string | [string | Opts & { clientId?: string }, Opts | undefined] | undefined;
const _useClient = async (
  ...props: any
): Promise<RedisPoolClient> => {
  let clientId = 'default';
  let options: Opts | undefined = undefined;

  if (props) {
    const [a, b] = props;
    if (typeof a === 'object') {
      const { clientId: clid, ...opts } = a;
      if (clid) {
        clientId = clid;
      }
      options = opts;
    } else if (typeof a === 'string') {
      clientId = a;
      options = b;
    }
  }

  return clients.client(clientId, options);  
}

// overloaded
async function useClient(): Promise<RedisPoolClient>;
async function useClient(clientId: string): Promise<RedisPoolClient>;
async function useClient(clientId: string, opts: Opts): Promise<RedisPoolClient>;
async function useClient(opts: Opts): Promise<RedisPoolClient>;

async function useClient(
  a?: string| Opts,
  b?: Opts,
): Promise<RedisPoolClient> {
  let clientId = 'default';
  let options: Opts | undefined = undefined;

  if (a && typeof a === 'object') {
    const { clientId: cliId, ...opts } = a;
    if (cliId) {
      clientId = cliId;
    }
    options = opts;
  } else if (typeof a === 'string') {
    clientId = a;
    options = b;
  }

  return clients.client(clientId, options);
}

// useage

async function demo() {
  await useClient({ redis: redisConfig, pool: { min: 2, max: 10 } })
    .then(async (client) => {
      await client.set('key', 'value');
      const value = await client.get('key');
      console.log(value);
    })
  await useClient()
    .then((client) => client.set('key', 'value')
      .then(() => client.get('key'))
      .then((value) => console.log(value))
      .finally(() => client.release())
    );
}

const useDemo = async () => useClient()
  .then((client) => client.set('key', 'value')
      .then(() => client.get('key'))
      .then((value) => console.log(value))
      .finally(() => client.release())
    );
