import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useTimelapseBack } from "@/hooks/replay/UseTimelapseBack";
import { useAppStore } from "@/store/AppStore";
import { renderWithApp } from "@/test/RenderWithApp";

const plan = {
	n_steps: 4,
	settings: {},
	kind: "add",
	area: false,
	step_of: [],
	ticks: [],
	step_time: [],
	step_session: [],
	real: "",
	real_seconds: 0,
};

function Back() {
	useTimelapseBack();
	return null;
}

const asked = (calls: { path: string }[]) => calls.filter((c) => c.path === "/api/replay").length;

describe("useTimelapseBack", () => {
	it("a page loaded while the app has a timelapse open brings it back, at its end (user)", async () => {
		const { calls } = renderWithApp(<Back />, { "GET /api/replay": plan });
		await waitFor(() =>
			expect(useAppStore.getState().replay).toMatchObject({ pos: 4, playing: false, recording: false }),
		);
		expect(asked(calls)).toBe(1);
	});

	it("none open: nothing comes back", async () => {
		const { calls } = renderWithApp(<Back />, { "GET /api/replay": null });
		await waitFor(() => expect(asked(calls)).toBe(1));
		expect(useAppStore.getState().replay).toBeNull();
	});

	it("asked once per page (not again when it draws again); one opened meanwhile stays", async () => {
		let answer: (v: unknown) => void = () => {};
		const { calls, rerender } = renderWithApp(<Back />, {
			"GET /api/replay": () => new Promise((r) => (answer = r)),
		});
		await waitFor(() => expect(asked(calls)).toBe(1));
		const mine = { plan: { ...plan, n_steps: 9 } as never, pos: 2, playing: true, recording: false };
		act(() => useAppStore.setState({ replay: mine })); // (opened on the page meanwhile)
		await act(async () => answer(plan));
		expect(useAppStore.getState().replay).toBe(mine);
		rerender(<Back />);
		expect(asked(calls)).toBe(1);
	});
});
