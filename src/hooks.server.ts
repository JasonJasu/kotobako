import { building } from "$app/environment";
import { getDB, initializeDB } from "./lib/server/db";

if (!building) await initializeDB(getDB());
