// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ReportsPage } from "./index.ts";
import { Wrapper, fakeClient } from "./test-support.tsx";

afterEach(cleanup);

const answers = {
  "GET /api/v1/crm/pipelines": () => ({ items: [] }),
  "GET /api/v1/crm/options/{kind}": () => ({ items: [] }),
  "GET /api/v1/crm/reports/pipeline": () => ({
    items: [
      {
        stageId: "s1",
        pipelineId: "p1",
        name: "Proposal",
        kind: "open",
        count: 3,
        unvalued: 1,
        totals: [{ currency: "EUR", count: 2, value: 1000, weighted: 500 }],
      },
    ],
  }),
  "GET /api/v1/crm/reports/stale-deals": () => ({ items: [], truncated: false }),
};

describe("ReportsPage", () => {
  it("builds its tables as valid HTML: the header row is in a thead, the headings are th", async () => {
    const { client } = fakeClient(answers);
    const { container } = render(
      <Wrapper client={client} permissions={["Crm.Reports.Read"]}>
        <ReportsPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Proposal")).toBeTruthy();
    expect(container.querySelector("tr thead, th tr, thead th thead")).toBeNull();
    expect(container.querySelector("thead > tr > th")).not.toBeNull();
  });

  it("shows the pipeline report with a range", async () => {
    const { client, calls } = fakeClient(answers);
    render(
      <Wrapper client={client} permissions={["Crm.Reports.Read"]}>
        <ReportsPage />
      </Wrapper>,
    );
    expect(await screen.findByText("Proposal")).toBeTruthy();
    const call = calls.find((c) => c.path === "/api/v1/crm/reports/pipeline");
    expect(call?.options).toMatchObject({
      query: { from: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as string },
    });
  });

  it("asks for no range for stale deals and refuses an owner that is not a guid", async () => {
    const { client, calls } = fakeClient(answers);
    render(
      <Wrapper client={client} permissions={["Crm.Reports.Read"]}>
        <ReportsPage />
      </Wrapper>,
    );
    fireEvent.change(screen.getByLabelText<HTMLSelectElement>("Report"), { target: { value: "stale" } });
    await waitFor(() => {
      expect(calls.some((c) => c.path === "/api/v1/crm/reports/stale-deals")).toBe(true);
    });
    const stale = calls.find((c) => c.path === "/api/v1/crm/reports/stale-deals");
    expect(JSON.stringify(stale?.options?.query)).not.toContain("from");
    expect(screen.queryByLabelText("From")).toBeNull();
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("Owner"), { target: { value: "nope" } });
    expect(await screen.findByText("The owner is an id (a guid).")).toBeTruthy();
  });

  it("does not ask the backend while a date is missing", async () => {
    const { client, calls } = fakeClient(answers);
    render(
      <Wrapper client={client} permissions={["Crm.Reports.Read"]}>
        <ReportsPage />
      </Wrapper>,
    );
    await screen.findByText("Proposal");
    const before = calls.length;
    fireEvent.change(screen.getByLabelText<HTMLInputElement>("From"), { target: { value: "" } });
    expect(await screen.findByText("Choose both dates, the first not after the second.")).toBeTruthy();
    expect(calls.length).toBe(before);
  });
});
