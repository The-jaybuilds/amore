# Models

There are currently no model files in this folder. The backend reads and
writes Supabase tables directly from its controllers, using the shared client
in [../config/supabase.js](../config/supabase.js).

Database table setup is kept separately in [../sql/README.md](../sql/README.md).
If a model layer is introduced later, document its responsibility here and
update the request flow in the backend README.
