// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { OptionsPage, PipelinesPage } from "./index.ts";
import { Wrapper, fakeClient, stubDialogs, tablesAreValid } from "./test-support.tsx";

stubDialogs();
afterEach(cleanup);

describe("OptionsPage", () => {
  it("lists a value and adds one with the names", async () => {
    const { client, calls } = fakeClient({
      "GET /api/v1/crm/options/{kind}": () => ({
        items: [
          {
            id: "o1",
            kind: "lead-source",
            code: "web",
            names: { en: "Web", cs: "Web" },
            position: 1,
            active: true,
            version: "1",
          },
        ],
      }),
      "POST /api/v1/crm/options/{kind}": () => ({ id: "o2" }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Options.Manage"]}>
        <OptionsPage />
      </Wrapper>,
    );
    expect(await screen.findByText("web")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add value" }));
    fireEvent.change(screen.getByLabelText("Code"), { target: { value: "fair" } });
    fireEvent.change(screen.getByLabelText("Name (English)"), { target: { value: "Fair" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => {
      expect(calls.some((call) => call.method === "POST" && call.path === "/api/v1/crm/options/{kind}")).toBe(
        true,
      );
    });
  });

  it("builds its table as valid HTML", async () => {
    const { client } = fakeClient({
      "GET /api/v1/crm/options/{kind}": () => ({
        items: [
          {
            id: "o1",
            kind: "lead-source",
            code: "web",
            names: { en: "Web" },
            position: 1,
            active: true,
            version: "1",
          },
        ],
      }),
    });
    const { container } = render(
      <Wrapper client={client} permissions={["Crm.Options.Manage"]}>
        <OptionsPage />
      </Wrapper>,
    );
    expect(await screen.findByText("web")).toBeTruthy();
    const result = tablesAreValid(container);
    expect(result.tables).toBeGreaterThan(0);
    expect(result.problems).toEqual([]);
  });

  it("offers no editing without Crm.Options.Manage", async () => {
    const { client } = fakeClient({
      "GET /api/v1/crm/options/{kind}": () => ({ items: [] }),
    });
    render(
      <Wrapper client={client} permissions={[]}>
        <OptionsPage />
      </Wrapper>,
    );
    await screen.findByText("CRM lists");
    expect(screen.queryByRole("button", { name: "Add value" })).toBeNull();
  });
});

describe("PipelinesPage", () => {
  it("shows the pipelines", async () => {
    const { client } = fakeClient({
      "GET /api/v1/crm/pipelines": () => ({
        items: [{ id: "p1", name: "Sales", active: true, stages: [], version: "1" }],
      }),
    });
    render(
      <Wrapper client={client} permissions={["Crm.Opportunities.Read"]}>
        <PipelinesPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Sales")).toBeTruthy();
  });
});
