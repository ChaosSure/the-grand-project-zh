import { screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { setAtlasGen } from "@/api/Http";
import { useCloseTimelapse } from "@/hooks/replay/UseCloseTimelapse";
import { useAppStore } from "@/store/AppStore";
import { renderWithApp } from "@/test/RenderWithApp";

let closed: boolean | undefined;

function Close() {
	const close = useCloseTimelapse();
	return (
		<button
			type="button"
			onClick={() =>
				void close().then((ok) => {
					closed = ok;
				})
			}
		>
			close
		</button>
	);
}

const open = () => useAppStore.setState({ replay: { plan: {} as never, pos: 0, playing: false, recording: false } });

describe("useCloseTimelapse", () => {
	afterEach(() => {
		closed = undefined;
		setAtlasGen(null);
	});

	it("tells the app, then closes the page's timelapse", async () => {
		const { user, calls } = renderWithApp(<Close />, { "POST /api/replay/close": { ok: true } });
		open();
		await user.click(screen.getByRole("button", { name: "close" }));
		await waitFor(() => expect(closed).toBe(true));
		expect(useAppStore.getState().replay).toBeNull();
		expect(calls.some((c) => c.path === "/api/replay/close")).toBe(true);
	});

	it("the app couldn't close it: it stays open on the page too, its button there to try again (CodeRabbit)", async () => {
		const { user } = renderWithApp(<Close />, {
			"POST /api/replay/close": () => {
				throw new Error("the app is busy");
			},
		});
		open();
		await user.click(screen.getByRole("button", { name: "close" }));
		await waitFor(() => expect(closed).toBe(false));
		expect(useAppStore.getState().error).toMatch(/busy/);
		expect(useAppStore.getState().replay).not.toBeNull();
	});

	it("another atlas came in while it closed: a timelapse open now is that atlas's and stays", async () => {
		setAtlasGen(1);
		const { user } = renderWithApp(<Close />, {
			"POST /api/replay/close": () => {
				setAtlasGen(2); // (another atlas opened, and its timelapse with it)
				return { ok: true };
			},
		});
		open();
		await user.click(screen.getByRole("button", { name: "close" }));
		await waitFor(() => expect(closed).toBe(false));
		expect(useAppStore.getState().replay).not.toBeNull();
	});
});
