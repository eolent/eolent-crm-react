// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { LeadsPage } from "./index.ts";
import { Wrapper, fakeClient, problem, stubDialogs } from "./test-support.tsx";

afterEach(cleanup);
const anyString: string = expect.any(String) as string;
stubDialogs();

const lead = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "11111111-1111-4111-8111-111111111111",
  name: "Jana Novak",
  email: "jana@example.test",
  phone: null,
  companyName: "Example Co",
  country: "CZ",
  language: "en",
  source: "web",
  note: null,
  ownerId: null,
  status: "new",
  disqualifyReason: null,
  version: "v1",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
  score: 5,
  ...over,
});

const options = {
  "GET /api/v1/crm/options/{kind}": () => ({
    items: [
      {
        id: "o1",
        kind: "lead-source",
        code: "web",
        names: { en: "Website" },
        position: 1,
        active: true,
        version: "1",
      },
    ],
  }),
};

const perms = [
  "Crm.Leads.Read",
  "Crm.Leads.Create",
  "Crm.Leads.Update",
  "Crm.Leads.Convert",
  "Crm.Leads.Merge",
  "Crm.Erase",
];

describe("the leads list", () => {
  it("lists leads with their status and source named, and asks for the unassigned ones with owner none", async () => {
    const { client, calls } = fakeClient({
      ...options,
      "GET /api/v1/crm/leads": () => ({ items: [lead()], nextCursor: null }),
    });
    render(
      <Wrapper client={client} permissions={perms}>
        <LeadsPage />
      </Wrapper>,
    );
    const row = await screen.findByRole("row", { name: /jana@example.test/ });
    expect(within(row).getByText("New")).toBeTruthy();
    await waitFor(() => {
      expect(within(row).getByText("Website")).toBeTruthy();
    });
    fireEvent.click(screen.getByLabelText("Unassigned only"));
    await waitFor(() => {
      expect(calls.at(-1)?.options).toMatchObject({ filter: { owner: "none" } });
    });
  });

  it("creates a lead with an idempotency key and nulls for what was left empty", async () => {
    const { client, calls } = fakeClient({
      ...options,
      "GET /api/v1/crm/leads": () => ({ items: [], nextCursor: null }),
      "POST /api/v1/crm/leads": () => lead(),
      "GET /api/v1/crm/leads/{leadId}": () => lead(),
      "GET /api/v1/crm/tags/{recordKind}/{recordId}": () => ({ tags: [] }),
      "GET /api/v1/crm/leads/{leadId}/score": () => ({ score: 0, entries: [] }),
      "GET /api/v1/crm/leads/{leadId}/history": () => ({ items: [] }),
    });
    render(
      <Wrapper client={client} permissions={perms}>
        <LeadsPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "New lead" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("E-mail"), { target: { value: "new@example.test" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST" && call.path === "/api/v1/crm/leads")).toBe(true);
    });
    const post = calls.find((call) => call.method === "POST");
    expect(post?.options).toMatchObject({
      body: { email: "new@example.test", name: null, phone: null, ownerId: null },
      headers: { "Idempotency-Key": anyString },
    });
  });

  it("shows a refusal of a duplicate address in the form", async () => {
    const { client } = fakeClient({
      ...options,
      "GET /api/v1/crm/leads": () => ({ items: [], nextCursor: null }),
      "POST /api/v1/crm/leads": () => {
        throw problem(409, "Crm.Leads.Duplicate", "A lead with this address exists");
      },
    });
    render(
      <Wrapper client={client} permissions={perms}>
        <LeadsPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "New lead" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("E-mail"), { target: { value: "dup@example.test" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    expect(await within(dialog).findByText("A lead with this address exists")).toBeTruthy();
  });
});

describe("the open lead", () => {
  const record = {
    ...options,
    "GET /api/v1/crm/leads": () => ({ items: [lead()], nextCursor: null }),
    "GET /api/v1/crm/leads/{leadId}": () => lead(),
    "GET /api/v1/crm/tags/{recordKind}/{recordId}": () => ({ tags: ["event"] }),
    "GET /api/v1/crm/leads/{leadId}/score": () => ({
      score: 5,
      entries: [
        {
          ruleId: "r",
          points: 5,
          triggerKey: "created",
          createdAt: "2026-12-01T10:00:00Z",
          expiresAt: null,
          live: true,
        },
      ],
    }),
    "GET /api/v1/crm/leads/{leadId}/history": () => ({
      items: [{ from: null, to: "new", reason: null, at: "2026-12-01T10:00:00Z", by: null }],
    }),
    "GET /api/v1/crm/pipelines": () => ({ items: [] }),
  };

  const open = async (client: ReturnType<typeof fakeClient>["client"], permissions = perms) => {
    render(
      <Wrapper client={client} permissions={permissions}>
        <LeadsPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Jana Novak" }));
    await screen.findByRole("heading", { name: /Jana Novak/ });
  };

  it("shows the tags, the score with its entries and the status history", async () => {
    const { client, calls } = fakeClient(record);
    await open(client);
    expect(await screen.findByText("event")).toBeTruthy();
    // The forms of convert and merge read their choices only when opened.
    expect(calls.some((call) => call.path === "/api/v1/crm/pipelines")).toBe(false);
    expect(await screen.findByText("Score 5")).toBeTruthy();
    expect(await screen.findByText(/5 points, created/)).toBeTruthy();
    expect(await screen.findByText(/→ New/)).toBeTruthy();
  });

  it("moves the lead to another status with the version it was read at", async () => {
    const { client, calls } = fakeClient({
      ...record,
      "POST /api/v1/crm/leads/{leadId}/actions/set-status": () => lead({ status: "working" }),
    });
    await open(client);
    fireEvent.click(await screen.findByRole("button", { name: "Move to Working" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/set-status"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/set-status"))?.options).toMatchObject({
      body: { status: "working", reason: null },
      headers: { "If-Match": anyString, "Idempotency-Key": anyString },
    });
  });

  it("offers no change to a person who may only read, and none on a converted lead", async () => {
    const { client } = fakeClient(record);
    await open(client, ["Crm.Leads.Read"]);
    expect(screen.queryByRole("button", { name: "Convert" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Move to/ })).toBeNull();
  });

  it("shows what a converted lead became, and offers no workflow on it", async () => {
    const { client } = fakeClient({
      ...record,
      "GET /api/v1/crm/leads/{leadId}": () =>
        lead({ status: "converted", convertedAt: "2026-12-10T10:00:00Z" }),
    });
    await open(client);
    expect(await screen.findByText(/Converted /)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Convert" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Merge" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Move to/ })).toBeNull();
  });

  it("sends no membership when the company box is ticked but no company is named", async () => {
    const { client, calls } = fakeClient({
      ...record,
      "GET /api/v1/crm/leads/{leadId}": () => lead({ companyName: null }),
      "POST /api/v1/crm/leads/{leadId}/actions/convert": () => lead({ status: "converted" }),
    });
    await open(client);
    fireEvent.click(await screen.findByRole("button", { name: "Convert" }));
    const dialog = await screen.findByRole("dialog", { name: "Convert" });
    fireEvent.click(within(dialog).getByLabelText("Also create a company"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Convert" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/convert"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/convert"))?.options).toMatchObject({
      body: { membership: false },
    });
  });

  it("converts a lead into a person and a company", async () => {
    const { client, calls } = fakeClient({
      ...record,
      "POST /api/v1/crm/leads/{leadId}/actions/convert": () => lead({ status: "converted" }),
    });
    await open(client);
    fireEvent.click(await screen.findByRole("button", { name: "Convert" }));
    const dialog = await screen.findByRole("dialog", { name: "Convert" });
    expect(within(dialog).getByLabelText<HTMLInputElement>(/First name/).value).toBe("Jana");
    fireEvent.click(within(dialog).getByRole("button", { name: "Convert" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/convert"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/convert"))?.options).toMatchObject({
      body: {
        person: { firstName: "Jana", lastName: "Novak" },
        company: { name: "Example Co", kind: "legalEntity" },
        membership: true,
      },
    });
  });

  it("asks for a reason before it disqualifies", async () => {
    const { client, calls } = fakeClient({
      ...record,
      "GET /api/v1/crm/options/{kind}": () => ({
        items: [
          {
            id: "o2",
            kind: "disqualify-reason",
            code: "no-budget",
            names: { en: "No budget" },
            position: 1,
            active: true,
            version: "1",
          },
        ],
      }),
    });
    await open(client);
    fireEvent.click(await screen.findByRole("button", { name: "Disqualify" }));
    const dialog = await screen.findByRole("dialog", { name: "Disqualify" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Disqualify" }));
    expect(calls.some((call) => call.path.endsWith("/set-status"))).toBe(false);
  });
});
