import { LookMark } from "@/components/bookmarks/LookPicker";
import type { ItemInfo } from "@/domain/map/ItemInfo";
import { useMeta } from "@/hooks/app/UseMeta";
import { bookmarkLook } from "@/logic/BookmarkLook";

/** The mark of the bookmark on a map (its icon and colour as set in Edit bookmark, else the page's), for the map's
 * header (user: where the abyss symbol shows, on the left); null when it has none. */
export function BookmarkMark({ info, size = 20 }: { info: ItemInfo; size?: number }) {
	const meta = useMeta().data;
	const b = info.bookmark_of;
	if (!b) return null;
	const look = bookmarkLook(b, { colour: meta?.colours.bookmark ?? "#f0c419" });
	return <LookMark colour={look.colour} icon={look.icon} plain={look.plain} size={size} />;
}
