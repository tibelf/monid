import { assert, assertEquals, assertRejects } from "@std/assert";
import { fromFileUrl } from "@std/path";
import { type RunInput } from "@shared/core";
import {
    loadFixture,
    runEndpoint,
    testBundle,
    testSealedUnit,
} from "@shared/testing";

const HERE = fromFileUrl(new URL("./", import.meta.url));
const INPUTS = JSON.parse(
    await Deno.readTextFile(`${HERE}test-inputs.json`),
) as Record<string, RunInput["body"]>;

const endpointIds = async (): Promise<string[]> => {
    const bundle = await testBundle();
    return Object.keys(bundle.endpoints)
        .filter((id) => id.startsWith("openai-fit#"))
        .sort();
};

const inputFor = (id: string): RunInput => {
    const body = INPUTS[id.split("#")[1]];
    assert(body !== undefined, `${id}: no test input in test-inputs.json`);
    return { body };
};

Deno.test("openai-fit: all 26 standard seedance-2.5 variants complete happy chain", async () => {
    const ids = await endpointIds();
    assertEquals(ids.length, 26);
    const fixture = await loadFixture(
        `${HERE}fixtures/synthetic-task-succeeded.json`,
    );
    for (const id of ids) {
        const result = await runEndpoint({
            unit: await testSealedUnit(id),
            input: inputFor(id),
            mode: "replay",
            fixture,
        });
        assertEquals(result.httpStatus, 200, id);
        assertEquals(result.isProviderError, false, id);
        assert(
            (result.usage.credits.default ?? 0) > 0,
            `${id}: expected positive CNY usage`,
        );
        const output = result.output as Record<string, unknown>;
        assertEquals(output.status, "completed", id);
        assertEquals(
            output.video_url,
            "https://cdn.openai.fit/videos/synthetic-output.mp4",
            id,
        );
    }
});

Deno.test("openai-fit: terminal task failure settles at zero usage", async () => {
    const fixture = await loadFixture(
        `${HERE}fixtures/synthetic-task-failed.json`,
    );
    const id = "openai-fit#v1/videos/seedance-2-5-alioth";
    const result = await runEndpoint({
        unit: await testSealedUnit(id),
        input: inputFor(id),
        mode: "replay",
        fixture,
    });
    assertEquals(result.httpStatus, 500);
    assertEquals(result.isProviderError, true);
    assertEquals(result.usage.credits, {});
});

Deno.test("openai-fit: submit 400 returns as DATA with zero usage", async () => {
    const fixture = await loadFixture(
        `${HERE}fixtures/synthetic-submit-400.json`,
    );
    const id = "openai-fit#v1/videos/seedance-2-5-merak";
    const result = await runEndpoint({
        unit: await testSealedUnit(id),
        input: inputFor(id),
        mode: "replay",
        fixture,
    });
    assertEquals(result.httpStatus, 400);
    assertEquals(result.isProviderError, true);
    assertEquals(result.usage.credits, {});
});

Deno.test("openai-fit: transient poll 500 throws retriable error", async () => {
    const fixture = await loadFixture(
        `${HERE}fixtures/synthetic-poll-500.json`,
    );
    const id = "openai-fit#v1/videos/seedance-2-5-pollux";
    await assertRejects(async () => {
        await runEndpoint({
            unit: await testSealedUnit(id),
            input: inputFor(id),
            mode: "replay",
            fixture,
        });
    });
});
