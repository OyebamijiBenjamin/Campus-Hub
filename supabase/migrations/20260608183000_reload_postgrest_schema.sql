-- Force PostgREST to reload new tables from the schema cache.

NOTIFY pgrst, 'reload schema';
