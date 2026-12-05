import { createHandler } from "./service.mjs";
Deno.serve(createHandler(name => Deno.env.get(name)));
