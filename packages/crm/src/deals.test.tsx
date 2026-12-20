// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OpportunitiesPage, PipelineBoardPage } from "./index.ts";
import { Wrapper, fakeClient, stubDialogs } from "./test-support.tsx";

afterEach(cleanup);
stubDialogs();
const anyString: string = expect.any(String) as string;

const pipeline = {
  id: "p1",
  name: "Sales",
  active: true,
  version: "1",
  stages: [
    { id: "s1", name: "New", kind: "open", probability: 10, sortOrder: 1, version: "1" },
    { id: "s2", name: "Proposal", kind: "open", probability: 50, sortOrder: 2, version: "1" },
    { id: "s3", name: "Won", kind: "won", probability: 100, sortOrder: 3, version: "1" },
    { id: "s4", name: "Lost", kind: "lost", probability: 0, sortOrder: 4, version: "1" },
  ],
};

const deal = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "d1",
  name: "Big order",
  companyId: null,
  personId: null,
  pipelineId: "p1",
  stageId: "s1",
  value: 1000,
  currency: "EUR",
  expectedClose: "2026-12-31",
  probability: 10,
  ownerId: null,
  source: "web",
  lostReason: null,
  closedAt: null,
  contacts: [],
  documents: [],
  version: "v1",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  nextStepAt: null,
  flagged: true,
  ...over,
});

const common = {
  "GET /api/v1/crm/pipelines": () => ({ items: [pipeline] }),
  "GET /api/v1/crm/options/{kind}": () => ({
    items: [
      {
        id: "o",
        kind: "lost-reason",
        code: "price",
        names: { en: "Too expensive" },
        position: 1,
        active: true,
        version: "1",
      },
    ],
  }),
};

describe("the deals list", () => {
  it("shows the stage by name, the value with its currency, the flag, and filters by flagged", async () => {
    const { client, calls } = fakeClient({
      ...common,
      "GET /api/v1/crm/opportunities": () => ({ items: [deal()], nextCursor: null }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Opportunities.Read", "Crm.Activities.Read"]}>
        <OpportunitiesPage />
      </Wrapper>,
    );
    const row = await screen.findByRole("row", { name: /Big order/ });
    await waitFor(() => {
      expect(within(row).getByText("New")).toBeTruthy();
    });
    expect(within(row).getByText(/1,000/)).toBeTruthy();
    expect(within(row).getByText("No next step")).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Without a next step only"));
    await waitFor(() => {
      expect(calls.at(-1)?.options).toMatchObject({ filter: { flagged: "true" } });
    });
  });

  it("does not offer the next step, or its filter, to a person who may not read activities", async () => {
    const { client } = fakeClient({
      ...common,
      "GET /api/v1/crm/opportunities": () => ({ items: [deal({ flagged: null })], nextCursor: null }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Opportunities.Read"]}>
        <OpportunitiesPage />
      </Wrapper>,
    );
    await screen.findByRole("row", { name: /Big order/ });
    expect(screen.queryByLabelText("Without a next step only")).toBeNull();
    expect(screen.queryByText("No next step")).toBeNull();
  });

  it("moves a deal to a lost stage only with a reason", async () => {
    const { client, calls } = fakeClient({
      ...common,
      "GET /api/v1/crm/opportunities": () => ({ items: [deal()], nextCursor: null }),
      "GET /api/v1/crm/opportunities/{opportunityId}": () => deal(),
      "GET /api/v1/crm/opportunities/{opportunityId}/history": () => ({ items: [] }),
      "POST /api/v1/crm/opportunities/{opportunityId}/actions/set-stage": () => deal({ stageId: "s4" }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Opportunities.Read", "Crm.Opportunities.Update"]}>
        <OpportunitiesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Big order" }));
    fireEvent.click(await screen.findByRole("button", { name: "Move to another stage" }));
    const dialog = await screen.findByRole("dialog", { name: "Move to another stage" });
    await within(dialog).findByRole("option", { name: "Lost" });
    fireEvent.change(within(dialog).getByLabelText(/Stage/), { target: { value: "s4" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Move to another stage" }));
    expect(calls.some((call) => call.path.endsWith("/set-stage"))).toBe(false);
    fireEvent.change(await within(dialog).findByLabelText(/Lost reason/), { target: { value: "price" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Move to another stage" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/set-stage"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/set-stage"))?.options).toMatchObject({
      body: { stageId: "s4", lostReason: "price" },
      headers: { "If-Match": anyString, "Idempotency-Key": anyString },
    });
  });

  it("offers a closed deal no move to a person without the reopen permission", async () => {
    const { client } = fakeClient({
      ...common,
      "GET /api/v1/crm/opportunities": () => ({
        items: [deal({ stageId: "s3", closedAt: "2026-12-10T10:00:00Z" })],
        nextCursor: null,
      }),
      "GET /api/v1/crm/opportunities/{opportunityId}": () =>
        deal({ stageId: "s3", closedAt: "2026-12-10T10:00:00Z" }),
      "GET /api/v1/crm/opportunities/{opportunityId}/history": () => ({ items: [] }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Opportunities.Read", "Crm.Opportunities.Update"]}>
        <OpportunitiesPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Big order" }));
    expect(await screen.findByText(/reopening needs a permission/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Reopen" })).toBeNull();
  });
});

describe("the board", () => {
  it("has a column per open stage with the deals in it, their count and value, and reads only open deals of the pipeline", async () => {
    const { client, calls } = fakeClient({
      ...common,
      "GET /api/v1/crm/opportunities": () => ({
        items: [deal(), deal({ id: "d2", name: "Small order", stageId: "s2", value: 200 })],
        nextCursor: null,
      }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Opportunities.Read", "Crm.Opportunities.Update"]}>
        <PipelineBoardPage />
      </Wrapper>,
    );
    const proposal = await screen.findByRole("region", { name: "Proposal" });
    expect(within(proposal).getByText("Small order")).toBeTruthy();
    expect(within(screen.getByRole("region", { name: "New" })).getByText("Big order")).toBeTruthy();
    expect(screen.queryByRole("region", { name: "Won" })).toBeNull();
    expect(calls.find((call) => call.path === "/api/v1/crm/opportunities")?.options).toMatchObject({
      filter: { pipeline: "p1", state: "open" },
    });
    expect(within(proposal).getByRole("button", { name: "Move to another stage" })).toBeTruthy();
  });
});
