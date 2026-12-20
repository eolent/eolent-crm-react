import { useState } from "react";
import type { ReactNode } from "react";
import { ifMatch } from "@eolent/api-client";
import { Allowed, usePermission } from "@eolent/core/react";
import { ProblemAlert, useDateTime, useT } from "@eolent/shell";
import { useChange, useResource } from "@eolent/shell/data";
import { Fields, FormActions } from "@eolent/shell/forms";
import type { FieldSpec, Values } from "@eolent/shell/forms";
import { Badge, Button, Inline, Section, Spinner, Stack, Text } from "@eolent/ui";
import type { CrmPaths } from "./api.ts";
import { useClient } from "./client.tsx";
import { useOptions } from "./options.ts";
import { RecordTags } from "./tags.tsx";
import { CrmTimeline } from "./timeline.tsx";

type JsonBody<Op> = Op extends { responses: { 200: { content: { "application/json": infer B } } } }
  ? B
  : never;
/** The CRM's profile of a person or company, as the API shows it. */
export type ProfileResponse = JsonBody<CrmPaths["/api/v1/crm/profiles/{partyKind}/{partyId}"]["get"]>;

/** The two kinds of party the CRM keeps a profile of. */
export type PartyKind = "person" | "company";

/**
 * What the CRM knows about a person or company of Parties, as a part for the record page of that party (or of any module that shows one): the owner, the lifecycle stage and the changes of it, the tags, the score and why, and the timeline.
 * It reads nothing and shows nothing without `Crm.Profiles.Read`; the owner and the stage change with `Crm.Profiles.Update`. A party with no profile shows the empty defaults, and the first change creates it.
 */
export function CrmProfileSection(props: {
  readonly partyKind: PartyKind;
  readonly partyId: string;
}): ReactNode {
  const allowed = usePermission("Crm.Profiles.Read");
  if (!allowed) {
    return null;
  }
  return <ProfileBody key={`${props.partyKind}:${props.partyId}`} {...props} />;
}

function ProfileBody(props: { readonly partyKind: PartyKind; readonly partyId: string }): ReactNode {
  const t = useT();
  const client = useClient();
  const profile = useResource(
    (signal) =>
      client.get("/api/v1/crm/profiles/{partyKind}/{partyId}", {
        path: { partyKind: props.partyKind, partyId: props.partyId },
        signal,
      }),
    [client, props.partyKind, props.partyId],
  );
  if (profile.result.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (profile.result.state === "failed") {
    return <ProblemAlert problem={profile.result.problem} onRetry={profile.reload} />;
  }
  const value = profile.result.value;
  return (
    <Stack>
      <ProfileFacts profile={value} partyKind={props.partyKind} onChanged={profile.reload} />
      <Section level={3} title={t("crm.tags.title")}>
        <RecordTags
          recordKind={props.partyKind}
          recordId={props.partyId}
          readOnly={false}
          permission="Crm.Profiles.Update"
        />
      </Section>
      <Section level={3} title={t("crm.score.title")}>
        <Text>{t("crm.score.total", { score: value.score })}</Text>
        {value.scoreEntries.length === 0 ? (
          <Text tone="muted">{t("crm.score.none")}</Text>
        ) : (
          <ul>
            {value.scoreEntries.map((entry) => (
              <li key={`${entry.ruleId}:${entry.triggerKey}:${entry.createdAt}`}>
                {t(entry.live ? "crm.score.entry" : "crm.score.entryExpired", {
                  points: entry.points,
                  trigger: entry.triggerKey,
                  at: entry.createdAt,
                })}
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section level={3} title={t("crm.profile.stageChanges")}>
        <StageChanges partyKind={props.partyKind} partyId={props.partyId} version={value.version} />
      </Section>
      <Section level={3} title={t("crm.timeline.title")}>
        <CrmTimeline record={{ kind: props.partyKind, id: props.partyId }} />
      </Section>
    </Stack>
  );
}

function ProfileFacts(props: {
  readonly profile: ProfileResponse;
  readonly partyKind: PartyKind;
  readonly onChanged: () => void;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const change = useChange();
  const stages = useOptions("lifecycle-stage");
  const { profile } = props;
  const [editing, setEditing] = useState(false);
  const [values, setValues] = useState<Values>({});
  const specs: readonly FieldSpec[] = [
    { name: "stage", label: t("crm.field.lifecycleStage"), type: "select", options: stages.choices },
    { name: "ownerId", label: t("crm.field.owner"), help: t("crm.help.owner"), format: "guid" },
  ];
  // The profile has a version once it exists; the first change creates it and sends none, and each later change is made on the version the one before it returned.
  const save = async (): Promise<void> => {
    const stage = (values.stage ?? "").trim();
    const owner = (values.ownerId ?? "").trim();
    let version = profile.version;
    const path = { partyKind: props.partyKind, partyId: profile.partyId };
    const next = (): { "Idempotency-Key": string; "If-Match"?: string } => ({
      "Idempotency-Key": crypto.randomUUID(),
      ...(version === null ? {} : { "If-Match": ifMatch({ version }) }),
    });
    if (stage !== (profile.lifecycleStage ?? "")) {
      const moved = await change.run(() =>
        client.post("/api/v1/crm/profiles/{partyKind}/{partyId}/actions/set-stage", {
          path,
          body: { stage: stage === "" ? null : stage },
          headers: next(),
        }),
      );
      if (moved === undefined) {
        return;
      }
      version = moved.version;
      if (owner !== (profile.ownerId ?? "")) {
        // The owner change may still fail: reload now, so a retry starts from the stage and version the backend already holds.
        props.onChanged();
      }
    }
    if (owner !== (profile.ownerId ?? "")) {
      const owned = await change.run(() =>
        client.post("/api/v1/crm/profiles/{partyKind}/{partyId}/actions/set-owner", {
          path,
          body: { ownerId: owner === "" ? null : owner },
          headers: next(),
        }),
      );
      if (owned === undefined) {
        return;
      }
    }
    setEditing(false);
    props.onChanged();
  };
  return (
    <Stack>
      <Inline>
        <Text>{t("crm.field.lifecycleStage")}:</Text>
        {profile.lifecycleStage === null ? (
          <Text tone="muted">{t("crm.profile.noStage")}</Text>
        ) : (
          <Badge>{stages.name(profile.lifecycleStage)}</Badge>
        )}
        <Text>
          {t("crm.field.owner")}: {profile.ownerId ?? t("crm.profile.noOwner")}
        </Text>
        <Allowed permission="Crm.Profiles.Update">
          {editing ? null : (
            <Button
              variant="outline"
              onClick={() => {
                setValues({ stage: profile.lifecycleStage ?? "", ownerId: profile.ownerId ?? "" });
                setEditing(true);
              }}
            >
              {t("crm.profile.edit")}
            </Button>
          )}
        </Allowed>
      </Inline>
      {editing ? (
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void save();
          }}
        >
          <Stack>
            <Fields
              prefix="profile"
              specs={specs}
              values={values}
              errors={change.fields}
              disabled={change.pending}
              onChange={(name, value) => {
                setValues({ ...values, [name]: value });
              }}
            />
            {change.problem === undefined ? null : <ProblemAlert problem={change.problem} />}
            <FormActions>
              <Button
                variant="outline"
                disabled={change.pending}
                onClick={() => {
                  setEditing(false);
                }}
              >
                {t("crm.cancel")}
              </Button>
              <Button type="submit" disabled={change.pending}>
                {t("crm.save")}
              </Button>
            </FormActions>
          </Stack>
        </form>
      ) : null}
    </Stack>
  );
}

function StageChanges(props: {
  readonly partyKind: PartyKind;
  readonly partyId: string;
  readonly version: string | null;
}): ReactNode {
  const t = useT();
  const client = useClient();
  const dateTime = useDateTime();
  const stages = useOptions("lifecycle-stage");
  const changes = useResource(
    (signal) =>
      client.get("/api/v1/crm/profiles/{partyKind}/{partyId}/stage-changes", {
        path: { partyKind: props.partyKind, partyId: props.partyId },
        signal,
      }),
    [client, props.partyKind, props.partyId, props.version],
  );
  if (changes.result.state === "loading") {
    return <Spinner label={t("crm.loading")} />;
  }
  if (changes.result.state === "failed") {
    return <ProblemAlert problem={changes.result.problem} onRetry={changes.reload} />;
  }
  const items = changes.result.value.items;
  if (items.length === 0) {
    return <Text tone="muted">{t("crm.history.none")}</Text>;
  }
  return (
    <ul>
      {items.map((item) => (
        <li key={item.id}>
          {t("crm.history.entry", {
            at: dateTime(item.changedAt),
            from: item.fromStage === null ? "" : stages.name(item.fromStage),
            to: stages.name(item.toStage),
          })}
          {item.ruleId === null ? "" : ` (${t("crm.profile.byRule")})`}
        </li>
      ))}
    </ul>
  );
}
