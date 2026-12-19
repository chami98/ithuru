import { migrate } from "../src/db/migrate";

export default async function setup() {
  await migrate("postgres://ithuru:ithuru@127.0.0.1:54340/ithuru_test");
}
