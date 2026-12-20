// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CrmProfileSection } from "./index.ts";
import { Wrapper, fakeClient } from "./test-support.tsx";

afterEach(cleanup);
const anyString: string = expect.any(String) as string;
const personId = "22222222-2222-4222-8222-222222222222";

const profile = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  partyKind: "person",
  partyId: personId,
  ownerId: null,
  lifecycleStage: null,
  tags: [],
  score: 0,
  scoreEntries: [],
  version: null,
  ...over,
});

const answers = {
  "GET /api/v1/crm/options/{kind}": () => ({
    items: [
      {
        id: "o",
        kind: "lifecycle-stage",
        code: "customer",
        names: { en: "Customer" },
        position: 1,
        active: true,
        version: "1",
      },
    ],
  }),
  "GET /api/v1/crm/tags/{recordKind}/{recordId}": () => ({ tags: [] }),
  "GET /api/v1/crm/profiles/{partyKind}/{partyId}/stage-changes": () => ({ items: [] }),
  "GET /api/v1/crm/timeline": () => ({ items: [], nextCursor: null }),
};

describe("CrmProfileSection", () => {
  it("shows nothing and reads nothing without Crm.Profiles.Read", () => {
    const { client, calls } = fakeClient(answers);
    const { container } = render(
      <Wrapper client={client} permissions={[]}>
        <CrmProfileSection partyKind="person" partyId={personId} />
      </Wrapper>,
    );
    expect(container.textContent).toBe("");
    expect(calls).toEqual([]);
  });

  it("shows the empty defaults of a party without a profile and the first change sends no version", async () => {
    const { client, calls } = fakeClient({
      ...answers,
      "GET /api/v1/crm/profiles/{partyKind}/{partyId}": () => profile(),
      "POST /api/v1/crm/profiles/{partyKind}/{partyId}/actions/set-stage": () =>
        profile({ lifecycleStage: "customer", version: "v1" }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Profiles.Read", "Crm.Profiles.Update"]}>
        <CrmProfileSection partyKind="person" partyId={personId} />
      </Wrapper>,
    );
    expect(await screen.findByText("None")).toBeTruthy();
    expect(screen.getByText(/Score 0/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Change owner or stage" }));
    fireEvent.change(await screen.findByLabelText("Lifecycle stage"), { target: { value: "customer" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/set-stage"))).toBe(true);
    });
    const options = calls.find((call) => call.path.endsWith("/set-stage"))?.options;
    expect(options).toMatchObject({ body: { stage: "customer" }, headers: { "Idempotency-Key": anyString } });
    expect(options?.headers).not.toHaveProperty("If-Match");
  });

  it("sends the version of an existing profile", async () => {
    const { client, calls } = fakeClient({
      ...answers,
      "GET /api/v1/crm/profiles/{partyKind}/{partyId}": () =>
        profile({ version: "v7", lifecycleStage: "customer" }),
      "POST /api/v1/crm/profiles/{partyKind}/{partyId}/actions/set-owner": () => profile({ version: "v8" }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Profiles.Read", "Crm.Profiles.Update"]}>
        <CrmProfileSection partyKind="person" partyId={personId} />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Change owner or stage" }));
    fireEvent.change(await screen.findByLabelText("Owner"), {
      target: { value: "33333333-3333-4333-8333-333333333333" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.some((call) => call.path.endsWith("/set-owner"))).toBe(true);
    });
    expect(calls.find((call) => call.path.endsWith("/set-owner"))?.options).toMatchObject({
      headers: { "If-Match": anyString },
    });
  });
});
