import { act, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useBookmarkActions } from "@/hooks/bookmarks/UseBookmarkActions";
import { useAppStore } from "@/store/AppStore";
import { renderWithApp } from "@/test/RenderWithApp";

function Actions({ done }: { done: () => void }) {
	const b = useBookmarkActions();
	return (
		<>
			<button type="button" onClick={() => b.remove([4, 5], { title: "T", text: "Remove them?", yes: "Remove" }, done)}>
				remove
			</button>
			<button type="button" onClick={() => b.toggle(4)}>
				toggle
			</button>
		</>
	);
}

describe("useBookmarkActions", () => {
	it("removes after asking, then calls back; the list isn't refetched by hand (the app's event does it)", async () => {
		const done = vi.fn();
		const { user, calls } = renderWithApp(<Actions done={done} />, { "POST /api/bookmarks/delete": { deleted: [] } });
		await user.click(screen.getByRole("button", { name: "remove" }));
		const ask = useAppStore.getState().confirm;
		expect(ask).toMatchObject({ title: "T", text: "Remove them?", yes: "Remove", danger: true });
		expect(calls.some((c) => c.path === "/api/bookmarks/delete")).toBe(false); // (asked first)
		act(() => ask?.onYes());
		await waitFor(() => expect(done).toHaveBeenCalled());
		expect(calls.find((c) => c.path === "/api/bookmarks/delete")?.body).toEqual({ ids: [4, 5] });
		expect(calls.some((c) => c.path === "/api/bookmarks")).toBe(false);
	});

	it("hides or shows one; an error is shown", async () => {
		const { user, calls } = renderWithApp(<Actions done={() => {}} />, {
			"POST /api/bookmarks/toggle": () => {
				throw new Error("no such bookmark");
			},
		});
		await user.click(screen.getByRole("button", { name: "toggle" }));
		await waitFor(() => expect(useAppStore.getState().error).toMatch(/no such bookmark/));
		expect(calls.some((c) => c.path === "/api/bookmarks/toggle")).toBe(true);
	});
});
