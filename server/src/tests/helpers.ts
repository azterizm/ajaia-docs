import type { Express } from "express";
import type request from "supertest";
import { createApp } from "../app";
import { createDatabase, type DatabaseContext } from "../db";

export type TestAgent = ReturnType<typeof request.agent>;
export interface TestContext {
  app: Express;
  database: DatabaseContext;
}

export async function testContext(): Promise<TestContext> {
  const database = await createDatabase({ memory: true });
  return { app: createApp(database.db), database };
}

export async function login(agent: TestAgent, email = "maya@ajaia.demo") {
  await agent.post("/api/auth/login").send({ email, password: "demo1234" }).expect(200);
}
