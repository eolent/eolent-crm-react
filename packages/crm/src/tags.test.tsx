// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { RecordTags } from "./tags.tsx";
import { Wrapper, fakeClient } from "./test-support.tsx";

afterEach(cleanup);

describe("RecordTags", () => {
  it("removes a tag with the label as a query parameter", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/tags/{recordKind}/{recordId}": () => ({ tags: ["vip"] }),
      "DELETE /api/v1/crm/tags/{recordKind}/{recordId}": () => ({ tags: [] }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Leads.Update"]}>
        <RecordTags recordKind="lead" recordId="11111111-1111-4111-8111-111111111111" readOnly={false} />
      </Wrapper>,
    );
    fireEvent.click(await screen.findByRole("button", { name: "Remove tag vip" }));
    await waitFor(() => {
      expect(calls.find((c) => c.method === "DELETE")?.options).toMatchObject({ query: { label: "vip" } });
    });
  });
});
