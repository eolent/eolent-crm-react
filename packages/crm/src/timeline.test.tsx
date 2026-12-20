// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CrmTimeline, MyTasksPage, crmModule } from "./index.ts";
import { Wrapper, fakeClient, stubDialogs } from "./test-support.tsx";
import { createAccess, createModuleRegistry } from "@eolent/core";

afterEach(cleanup);
stubDialogs();
const anyString: string = expect.any(String) as string;
const leadRecord = { kind: "lead", id: "11111111-1111-4111-8111-111111111111" } as const;

const timeline = {
  "GET /api/v1/crm/timeline": () => ({
    items: [
      {
        type: "activity",
        id: "a1",
        at: "2026-12-02T10:00:00Z",
        kind: "call",
        subject: "Intro call",
        from: null,
        to: null,
        reason: null,
        by: null,
      },
      {
        type: "leadStatus",
        id: "s1",
        at: "2026-12-01T10:00:00Z",
        kind: null,
        subject: null,
        from: null,
        to: "new",
        reason: null,
        by: null,
      },
    ],
    nextCursor: null,
  }),
};

describe("CrmTimeline", () => {
  it("shows nothing and reads nothing without Crm.Activities.Read", () => {
    const { client, calls } = fakeClient(timeline);
    const { container } = render(
      <Wrapper client={client} permissions={[]}>
        <CrmTimeline record={leadRecord} />
      </Wrapper>,
    );
    expect(container.textContent).toBe("");
    expect(calls).toEqual([]);
  });

  it("reads the timeline of the record by its filter and lists activities and status changes", async () => {
    const { client, calls } = fakeClient(timeline);
    render(
      <Wrapper client={client} permissions={["Crm.Activities.Read"]}>
        <CrmTimeline
          record={{ kind: "external", module: "helpdesk", entityType: "ticket", entityId: "42" }}
        />
      </Wrapper>,
    );
    expect(await screen.findByText("Call: Intro call")).toBeTruthy();
    expect(screen.getByText(/Status: {2}→ New|Status: → New/)).toBeTruthy();
    expect(calls[0]?.options).toMatchObject({ filter: { record: "external:helpdesk:ticket:42" } });
    expect(screen.queryByRole("button", { name: "Log an activity" })).toBeNull();
  });

  it("logs a task on the record with its due time and an idempotency key", async () => {
    const { client, calls } = fakeClient({
      ...timeline,
      "POST /api/v1/crm/activities": () => ({ id: "a2" }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Activities.Read", "Crm.Activities.Create"]}>
        <CrmTimeline record={leadRecord} />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Log an activity" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Kind/), { target: { value: "task" } });
    fireEvent.change(within(dialog).getByLabelText(/Subject/), { target: { value: "Send offer" } });
    fireEvent.change(within(dialog).getByLabelText(/Due/), { target: { value: "2026-12-24T09:00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST")).toBe(true);
    });
    expect(calls.find((call) => call.method === "POST")?.options).toMatchObject({
      body: {
        kind: "task",
        subject: "Send offer",
        dueAt: new Date("2026-12-24T09:00").toISOString(),
        startsAt: null,
        links: [{ kind: "lead", recordId: leadRecord.id }],
      },
      headers: { "Idempotency-Key": anyString },
    });
  });

  it("marks a task done with the version it was read at", async () => {
    const task = {
      id: "t1",
      kind: "task",
      subject: "Send offer",
      body: null,
      ownerId: null,
      at: "2026-12-24T09:00:00Z",
      occurredAt: null,
      startsAt: null,
      endsAt: null,
      dueAt: "2026-12-24T09:00:00Z",
      location: null,
      doneAt: null,
      doneBy: null,
      links: [],
      attendees: [],
      version: "v1",
      createdAt: "2026-12-01T10:00:00Z",
      updatedAt: "2026-12-01T10:00:00Z",
    };
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/activities": () => ({ items: [task], nextCursor: null }),
      "GET /api/v1/crm/activities/{activityId}": () => task,
      "POST /api/v1/crm/activities/{activityId}/actions/set-done": () => ({
        ...task,
        doneAt: "2026-12-20T09:00:00Z",
      }),
    });
    render(
      <Wrapper
        client={client}
        permissions={["Crm.Activities.Read", "Crm.Activities.Update"]}
        subject={leadRecord.id}
      >
        <MyTasksPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Send offer" }));
    fireEvent.click(await screen.findByRole("button", { name: "Mark done" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/set-done"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/set-done"))?.options).toMatchObject({
      body: { done: true },
      headers: { "If-Match": anyString },
    });
    // The list asked for open tasks only.
    expect(calls[0]?.options).toMatchObject({
      filter: { kind: "task", state: "open", owner: leadRecord.id },
    });
  });
});

describe("the module", () => {
  it("registers leads and tasks only for a person who may read them", () => {
    const registry = createModuleRegistry();
    registry.register(crmModule());
    const access = createAccess({ tenantId: "t", permissions: ["Crm.Leads.Read"], features: {} });
    expect(registry.routes(access).map((route) => route.path)).toEqual(["/leads", "/leads/:id"]);
    const both = createAccess({
      tenantId: "t",
      permissions: ["Crm.Leads.Read", "Crm.Activities.Read"],
      features: {},
    });
    expect(registry.routes(both).map((route) => route.path)).toContain("/tasks");
    expect(registry.routes(createAccess({ tenantId: "t", permissions: [], features: {} }))).toEqual([]);
  });
});
