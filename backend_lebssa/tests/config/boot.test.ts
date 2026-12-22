import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:net";
import path from "node:path";
import { test } from "node:test";
import "../setup/env";

const BACKEND_ROOT = path.resolve(__dirname, "../..");
const SERVER_ENTRY = path.join(BACKEND_ROOT, "src", "server.ts");

interface SpawnedServer {
  child: ChildProcess;
  stdout: () => string;
  stderr: () => string;
}

function spawnServer(env: NodeJS.ProcessEnv): SpawnedServer {
  const child = spawn(process.execPath, ["--import", "tsx", SERVER_ENTRY], {
    cwd: BACKEND_ROOT,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });

  let stdout = "";
  let stderr = "";
  child.stdout?.setEncoding("utf8").on("data", (chunk: string) => {
    stdout += chunk;
  });
  child.stderr?.setEncoding("utf8").on("data", (chunk: string) => {
    stderr += chunk;
  });

  return { child, stdout: () => stdout, stderr: () => stderr };
}

function waitForListening(server: SpawnedServer, timeoutMs: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = (): void => {
      clearTimeout(timer);
      clearInterval(poll);
      server.child.off("exit", onExit);
    };

    const onExit = (code: number | null): void => {
      cleanup();
      reject(new Error(`Server exited before listening (code ${code}).\n${server.stdout()}`));
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`Server did not start in time.\nstdout: ${server.stdout()}`));
    }, timeoutMs);

    const poll = setInterval(() => {
      if (server.stdout().includes("listening")) {
        cleanup();
        resolve();
      }
    }, 50);

    server.child.once("exit", onExit);
  });
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once("error", reject);
    probe.listen(0, "127.0.0.1", () => {
      const address = probe.address();
      if (address === null || typeof address === "string") {
        probe.close();
        reject(new Error("Could not determine a free port"));
        return;
      }
      const { port } = address;
      probe.close(() => resolve(port));
    });
  });
}

test("boot : une configuration invalide empêche le démarrage", { timeout: 30_000 }, async () => {
  const childEnv: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "test",
    // Ignore un éventuel `.env` local : le test fournit lui-même l'environnement.
    DOTENV_CONFIG_PATH: path.join(BACKEND_ROOT, ".env.test-disabled"),
  };
  delete childEnv.JWT_REFRESH_SECRET;
  childEnv.JWT_ACCESS_SECRET = "too-short-secret";

  const server = spawnServer(childEnv);
  const [code] = await once(server.child, "exit");

  assert.equal(code, 1);
  assert.match(server.stderr(), /Invalid environment variables/);
  assert.match(server.stderr(), /JWT_ACCESS_SECRET/);
  assert.match(server.stderr(), /JWT_REFRESH_SECRET/);
  assert.doesNotMatch(server.stderr(), /too-short-secret/);
  assert.doesNotMatch(server.stdout(), /listening/);
});

test("boot : démarre, répond à /health et s'arrête proprement", { timeout: 45_000 }, async () => {
  const port = await getFreePort();
  const server = spawnServer({ ...process.env, NODE_ENV: "test", PORT: String(port) });

  try {
    await waitForListening(server, 30_000);

    const response = await fetch(`http://127.0.0.1:${port}/health`);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { status: "ok" });

    if (process.platform !== "win32") {
      const exitPromise = once(server.child, "exit");
      server.child.kill("SIGTERM");
      const [code] = await exitPromise;
      assert.equal(code, 0);
    }
  } finally {
    if (server.child.exitCode === null && server.child.signalCode === null) {
      const exitPromise = once(server.child, "exit");
      server.child.kill();
      await exitPromise;
    }
  }
});
