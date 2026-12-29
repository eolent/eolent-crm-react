// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ConsentPage, EmailTemplatesPage, MailboxesPage, RulesPage } from "./index.ts";
import { Wrapper, fakeClient, stubDialogs, tablesAreValid } from "./test-support.tsx";

stubDialogs();
afterEach(cleanup);

const template = {
  id: "t1",
  name: "Hello",
  language: "en",
  subject: "Hi",
  body: "Dear",
  active: true,
  purpose: null,
  version: "1",
  createdAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
};

describe("EmailTemplatesPage", () => {
  it("lists the templates with the turned-off ones and adds one", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/email-templates": () => ({ items: [template], fields: [] }),
      "POST /api/v1/crm/email-templates": () => ({ ...template, id: "t2" }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Email.Templates.Manage"]}>
        <EmailTemplatesPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Hello")).toBeTruthy();
    expect(calls[0]?.options).toMatchObject({ query: { includeInactive: true } });
    fireEvent.click(screen.getByRole("button", { name: "New template" }));
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("Name"), { target: { value: "Bye" } });
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("Language"), { target: { value: "en" } });
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("Subject"), { target: { value: "Bye" } });
    fireEvent.change(screen.getByLabelText<HTMLTextAreaElement>("Text"), { target: { value: "Bye now" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST")).toBe(true);
    });
  });

  it("builds the generic admin table as valid HTML", async () => {
    const { client } = fakeClient({
      "GET /api/v1/crm/email-templates": () => ({ items: [template], fields: [] }),
    });
    const { container } = render(
      <Wrapper client={client} permissions={["Crm.Email.Templates.Manage"]}>
        <EmailTemplatesPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Hello")).toBeTruthy();
    const result = tablesAreValid(container);
    expect(result.tables).toBeGreaterThan(0);
    expect(result.problems).toEqual([]);
  });

  it("offers no change without the permission", async () => {
    const { client } = fakeClient({
      "GET /api/v1/crm/email-templates": () => ({ items: [template], fields: [] }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Email.Send"]}>
        <EmailTemplatesPage />
      </Wrapper>,
    );
    await screen.findByText("Hello");
    expect(screen.queryByRole("button", { name: "New template" })).toBeNull();
  });
});

describe("MailboxesPage", () => {
  it("sends the password in a password box and shows it nowhere", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/mailboxes": () => ({ items: [] }),
      "POST /api/v1/crm/mailboxes": () => ({}),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Mailboxes.Manage"]}>
        <MailboxesPage />
      </Wrapper>,
    );
    await screen.findByText("No mailboxes yet.");
    fireEvent.click(screen.getByRole("button", { name: "New mailbox" }));
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("Name"), { target: { value: "Sales" } });
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("Server"), {
      target: { value: "imap.example.test" },
    });
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("User name"), { target: { value: "sales" } });
    const password = screen.getByLabelText<HTMLInputElement>("Password");
    expect(password.type).toBe("password");
    fireEvent.change(password, { target: { value: "not-a-real-secret" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST")).toBe(true);
    });
  });
});

describe("RulesPage", () => {
  it("refuses a condition that is not JSON without calling the backend", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/rules": () => ({ items: [] }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Rules.Manage"]}>
        <RulesPage />
      </Wrapper>,
    );
    await screen.findByText("No rules yet.");
    fireEvent.click(screen.getByRole("button", { name: "New rule" }));
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("Name"), { target: { value: "Score" } });
    fireEvent.change(screen.getByLabelText<HTMLTextAreaElement>("Condition (JSON)"), {
      target: { value: "{oops" },
    });
    fireEvent.change(screen.getByLabelText<HTMLTextAreaElement>("Action (JSON)"), {
      target: { value: "{}" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("The condition and the action must be JSON.")).toBeTruthy();
    expect(calls.filter((call) => call.method === "POST")).toEqual([]);
  });
});

describe("ConsentPage", () => {
  it("reads the consent of an address and lists the suppressed ones", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/consent": () => ({ items: [] }),
      "GET /api/v1/crm/suppressions": () => ({
        items: [
          {
            id: "s1",
            address: "no@example.test",
            reason: "asked",
            addedAt: "2026-01-01T00:00:00Z",
            addedBy: null,
          },
        ],
        nextCursor: null,
      }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Consent.Read"]}>
        <ConsentPage />
      </Wrapper>,
    );
    expect(await screen.findByText("no@example.test")).toBeTruthy();
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("E-mail address"), {
      target: { value: "lena@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path === "/api/v1/crm/consent" && call.method === "GET")).toBe(true);
    });
  });
});
