import { signedIn } from "../lib/auth";
import { recentPhotos } from "../lib/site";
import Login from "./login";
import Studio from "./studio";

export const dynamic = "force-dynamic";
export default async function Page() {
  return (await signedIn()) ? <Studio /> : <Login recent={await recentPhotos()} />;
}
