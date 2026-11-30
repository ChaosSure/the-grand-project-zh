import { describe, expect, it } from "vitest";
import { BookmarkMark } from "@/components/map/BookmarkMark";
import { nodeInfo } from "@/test/Fixtures";
import { renderWithApp } from "@/test/RenderWithApp";

describe("BookmarkMark", () => {
	it("nothing without a bookmark on the map", () => {
		const { container } = renderWithApp(<BookmarkMark info={nodeInfo} />);
		expect(container.innerHTML).toBe("");
	});

	it("the bookmark's own look: a symbol in its colour, or the bookmark sign", () => {
		const own = {
			...nodeInfo,
			bookmark_of: { id: 1, name: "a", group: "B", note: "", icon: "sym:triangle", colour: "#ff0000" },
		};
		const { container } = renderWithApp(<BookmarkMark info={own} />);
		expect(container.querySelector("path")?.getAttribute("fill")).toBe("#ff0000");
		const plain = { ...nodeInfo, bookmark_of: { id: 1, name: "a", group: "B", note: "" } };
		const two = renderWithApp(<BookmarkMark info={plain} />);
		expect(two.container.querySelector("svg")).not.toBeNull();
	});
});
