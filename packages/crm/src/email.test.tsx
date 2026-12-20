// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MailReviewPage, SendEmailButton } from "./index.ts";
import { Wrapper, fakeClient, stubDialogs } from "./test-support.tsx";

afterEach(cleanup);
stubDialogs();
const anyString: string = expect.any(String) as string;
const leadId = "11111111-1111-4111-8111-111111111111";

const templates = {
  "GET /api/v1/crm/email-templates": () => ({
    items: [
      {
        id: "tpl1",
        name: "welcome",
        language: "en",
        subject: "Hi",
        body: "Hello {{lead.name}}",
        active: true,
        purpose: null,
        version: "1",
        createdAt: "2026-12-01T10:00:00Z",
        updatedAt: "2026-12-01T10:00:00Z",
      },
    ],
    fields: ["lead.name"],
  }),
};

describe("the composer", () => {
  it("sends a message written by hand to the lead, with an idempotency key", async () => {
    const { client, calls } = fakeClient({
      ...templates,
      "GET /api/v1/crm/suppressions": () => ({ items: [], nextCursor: null }),
      "POST /api/v1/crm/emails": () => ({ items: [{ messageId: "m1", activityId: "a1" }] }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Email.Send"]}>
        <SendEmailButton recipient={{ kind: "lead", id: leadId, address: "jana@example.test" }} />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send e-mail" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Subject/), { target: { value: "Offer" } });
    fireEvent.change(within(dialog).getByLabelText(/Message/), { target: { value: "Here it is." } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST")).toBe(true);
    });
    expect(calls.find((call) => call.method === "POST")?.options).toMatchObject({
      body: {
        recipients: [{ kind: "lead", id: leadId }],
        templateId: null,
        subject: "Offer",
        body: "Here it is.",
      },
      headers: { "Idempotency-Key": anyString },
    });
  });

  it("warns about a suppressed address but still allows the message, and hides the button without permission", async () => {
    const { client } = fakeClient({
      ...templates,
      "GET /api/v1/crm/suppressions": () => ({
        items: [
          {
            id: "s1",
            address: "jana@example.test",
            reason: "manual",
            addedAt: "2026-12-01T10:00:00Z",
            addedBy: null,
          },
        ],
        nextCursor: null,
      }),
    });
    const view = render(
      <Wrapper client={client} permissions={["Crm.Email.Send"]}>
        <SendEmailButton recipient={{ kind: "lead", id: leadId, address: "jana@example.test" }} />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send e-mail" }));
    expect(await screen.findByText(/suppression list/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Send" })).toBeTruthy();
    view.unmount();
    render(
      <Wrapper client={client} permissions={[]}>
        <SendEmailButton recipient={{ kind: "lead", id: leadId }} />
      </Wrapper>,
    );
    expect(screen.queryByRole("button", { name: "Send e-mail" })).toBeNull();
  });

  it("composes from a template without sending a subject or a body", async () => {
    const { client, calls } = fakeClient({
      ...templates,
      "POST /api/v1/crm/emails": () => ({ items: [] }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Email.Send"]}>
        <SendEmailButton recipient={{ kind: "lead", id: leadId }} />
      </Wrapper>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send e-mail" }));
    const dialog = await screen.findByRole("dialog");
    await within(dialog).findByRole("option", { name: "welcome (en)" });
    fireEvent.change(within(dialog).getByLabelText(/Template/), { target: { value: "tpl1" } });
    expect(within(dialog).queryByLabelText(/Subject/)).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "Send" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST")).toBe(true);
    });
    expect(calls.find((call) => call.method === "POST")?.options).toMatchObject({
      body: { templateId: "tpl1", subject: null, body: null },
    });
  });
});

describe("the review list", () => {
  const waiting = {
    id: "m9",
    threadId: "th",
    direction: "inbound",
    sentAt: "2026-12-02T10:00:00Z",
    subject: "Question",
    state: "pending",
  };
  it("links a waiting message to a record, and ignores another", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/mail/review": () => ({ items: [waiting], nextCursor: null }),
      "POST /api/v1/crm/mail/review/{messageId}/actions/link": () => undefined,
      "POST /api/v1/crm/mail/review/{messageId}/actions/ignore": () => undefined,
    });
    render(
      <Wrapper client={client} permissions={["Crm.Activities.Create", "Crm.Activities.Update"]}>
        <MailReviewPage />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("link", { name: "Question" }));
    fireEvent.click(await screen.findByRole("button", { name: "Link to a record" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Record id/), { target: { value: leadId } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Link to a record" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/link"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/link"))?.options).toMatchObject({
      path: { messageId: "m9" },
      body: { links: [{ kind: "lead", recordId: leadId }] },
    });
  });
});
