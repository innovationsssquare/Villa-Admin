import { runKeepaliveCron } from "@/lib/cronKeepalive";

export async function GET(request) {
  return runKeepaliveCron(request);
}
