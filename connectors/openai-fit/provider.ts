import { defineProvider, presets } from "@shared/core";

/**
 * openai.fit — OpenAI-compatible AI video aggregation gateway.
 *
 * All standard Seedance 2.5 variants on openai.fit share the same async video
 * lifecycle (`POST /v1/videos` → `GET /v1/videos/{task_id}`) and Bearer auth,
 * while each variant is authored as its own endpoint with its exact capability
 * boundaries and CNY rate card (flat per-call, per-second, or Ark token-based).
 */
export default defineProvider({
    name: "openai-fit",
    meta: {
        displayName: "openai.fit",
        summary:
            "AI video generation gateway hosting multiple Seedance 2.5 channel variants.",
        description:
            "Aggregation gateway providing 17 standard Seedance 2.5 video " +
            "variants with distinct pricing models (flat per-video, " +
            "per-second, and Ark token-based) and capability limits " +
            "(resolutions, durations, reference images/videos/audios, " +
            "first/last frame, and real-human reference support).",
        homepageUrl: "https://openai.fit",
        docsUrl: "https://openai.fit/docs",
        categories: ["video-generation", "image-generation"],
        notes: [
            "Video generation is asynchronous via POST /v1/videos and GET /v1/videos/{task_id}.",
            "GPT Image generation and editing are synchronous via POST /v1/images/generations and POST /v1/images/edits.",
            "Failed submissions and failed tasks are refunded in full (zero usage).",
            "Reference media URLs must be publicly reachable http(s) URLs.",
            "Rate cards are denominated in CNY (Chinese Yuan) per openai.fit published pricing.",
        ],
    },
    auth: { inject: presets.auth.bearer() },
    request: {
        baseUrl: "https://openai.fit",
        headers: { Accept: "application/json" },
    },
    timeouts: { requestMs: 60_000, runMs: 1_800_000, pollMs: 15_000 },
    lifecycle: {
        start: async ({ utils, logger }) => {
            const res = await utils.request();
            if (res.status < 200 || res.status >= 300) {
                return {
                    kind: "COMPLETED",
                    httpStatus: res.status,
                    output: res.body,
                };
            }
            const idTop = utils.json.optionalGet(res.body, "$.id");
            const idTask = utils.json.optionalGet(res.body, "$.task_id");
            const idData = utils.json.optionalGet(res.body, "$.data.id");
            const taskId = typeof idTop === "string" && idTop !== ""
                ? idTop
                : typeof idTask === "string" && idTask !== ""
                ? idTask
                : typeof idData === "string" && idData !== ""
                ? idData
                : "";
            if (taskId === "") {
                throw Object.assign(
                    new Error("openai.fit submit returned no task id"),
                    { retriable: false },
                );
            }
            logger.debug("openai.fit video task submitted", { taskId });
            return { kind: "RUNNING", state: { externalRunId: taskId } };
        },
        poll: async ({ data, utils, logger }) => {
            const runId = data.lifecycle.state.externalRunId;
            if (runId === undefined) {
                throw Object.assign(
                    new Error("openai.fit poll without externalRunId in state"),
                    { retriable: false },
                );
            }
            const res = await utils.http({
                method: "GET",
                path: "/v1/videos/" + encodeURIComponent(runId),
            });
            if (res.status < 200 || res.status >= 300) {
                throw new Error(
                    "openai.fit task query returned " + String(res.status),
                );
            }
            const task = res.body;
            const rawStatus = utils.json.optionalGet(task, "$.status");
            const status = typeof rawStatus === "string"
                ? rawStatus.toLowerCase()
                : "";
            if (
                status === "queued" || status === "pending" ||
                status === "running" || status === "processing" ||
                status === "in_progress" || status === "submitted" ||
                status === ""
            ) {
                return {
                    kind: "RUNNING",
                    state: {
                        externalRunId: runId,
                        ...(status !== "" ? { stage: status } : {}),
                    },
                };
            }
            if (
                status === "failed" || status === "cancelled" ||
                status === "canceled" || status === "expired" ||
                status === "error"
            ) {
                logger.warn("openai.fit task reached terminal failure", {
                    runId,
                    status,
                });
                return {
                    kind: "COMPLETED",
                    httpStatus: 500,
                    providerHttpStatus: res.status,
                    output: task,
                };
            }
            const u1 = utils.json.optionalGet(task, "$.video_url");
            const u2 = utils.json.optionalGet(task, "$.url");
            const u3 = utils.json.optionalGet(task, "$.content.video_url");
            const u4 = utils.json.optionalGet(task, "$.output.video_url");
            const u5 = utils.json.optionalGet(task, "$.data.video_url");
            const u6 = utils.json.optionalGet(task, "$.data.url");
            const videoUrl = [u1, u2, u3, u4, u5, u6].find((v) =>
                typeof v === "string" && v !== ""
            );
            if (typeof videoUrl !== "string") {
                if (status === "completed" || status === "succeeded") {
                    const contentUrl =
                        "https://openai.fit/v1/videos/" +
                        encodeURIComponent(runId) + "/content";
                    return {
                        kind: "COMPLETED",
                        httpStatus: 200,
                        providerHttpStatus: res.status,
                        output: utils.json.merge(
                            typeof task === "object" && task !== null &&
                                !Array.isArray(task)
                                ? task
                                : {},
                            {
                                video_url: contentUrl,
                                content_requires_auth: true,
                            },
                        ),
                    };
                }
                logger.warn("openai.fit task completed without video_url", {
                    runId,
                    status,
                });
                return {
                    kind: "COMPLETED",
                    httpStatus: 502,
                    providerHttpStatus: res.status,
                    output: task,
                };
            }
            return {
                kind: "COMPLETED",
                httpStatus: 200,
                providerHttpStatus: res.status,
                output: task,
            };
        },
    },
    output: {
        fromError: ({ data, utils }) => {
            const nested = utils.json.optionalGet(
                data.output,
                "$.error.message",
            );
            const flat = utils.json.optionalGet(data.output, "$.message");
            const code = utils.json.optionalGet(data.output, "$.error.code");
            const message = typeof nested === "string"
                ? nested
                : typeof flat === "string"
                ? flat
                : "openai.fit API error";
            return {
                message,
                ...(typeof code === "string" ? { code } : {}),
                raw: data.output,
            };
        },
    },
    usage: {
        credits: { default: { label: "CNY (Chinese Yuan)" } },
        consolidate: ({ data, utils }) => ({
            credits: {},
            output: utils.json.pluck(data.output, "$.usage").rest,
        }),
    },
});
