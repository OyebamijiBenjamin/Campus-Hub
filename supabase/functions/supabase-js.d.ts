declare module "npm:@supabase/supabase-js@2" {
  export interface SupabaseQueryBuilder {
    select(query: string): SupabaseQueryBuilder;
    eq(column: string, value: unknown): SupabaseQueryBuilder;
    ilike(column: string, value: string): SupabaseQueryBuilder;
    in(column: string, values: unknown[]): SupabaseQueryBuilder;
    order(column: string, options?: unknown): SupabaseQueryBuilder;
    limit(count: number): SupabaseQueryBuilder;
    maybeSingle(): Promise<unknown>;
    insert(values: unknown): SupabaseQueryBuilder;
    update(values: unknown): SupabaseQueryBuilder;
    upsert(values: unknown, opts?: unknown): SupabaseQueryBuilder;
    delete(): SupabaseQueryBuilder;
    then<TResult1 = unknown, TResult2 = never>(
      onfulfilled?: ((value: unknown) => TResult1 | PromiseLike<TResult1>) | null,
      onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
    ): Promise<TResult1 | TResult2>;
    catch<TResult = never>(
      onrejected?: ((reason: unknown) => TResult | PromiseLike<TResult>) | null,
    ): Promise<unknown | TResult>;
  }

  export interface SupabaseClient<Database = unknown, SchemaName extends string = string, AuthSchemaName extends string = string, Schema = unknown, Auth = unknown> {
    auth: {
      getUser(): Promise<unknown>;
      admin: {
        listUsers(options?: { page?: number; perPage?: number }): Promise<unknown>;
        updateUserById(id: string, attributes: unknown): Promise<unknown>;
        createUser(attributes: unknown): Promise<unknown>;
        deleteUser(id: string): Promise<unknown>;
        generateLink(attributes: unknown): Promise<unknown>;
      };
    };
    from(table: string): SupabaseQueryBuilder;
    storage: {
      from(bucket: string): {
        upload(path: string, file: File, options?: unknown): Promise<unknown>;
        remove(paths: string[]): Promise<unknown>;
      };
    };
  }

  export function createClient<Database = unknown, SchemaName extends string = string, AuthSchemaName extends string = string, Schema = unknown, Auth = unknown>(
    url: string,
    key: string,
    options?: unknown,
  ): SupabaseClient<Database, SchemaName, AuthSchemaName, Schema, Auth>;
}
