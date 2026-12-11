import {
	useLayoutEffect,
	useRef,
	useState,
	type KeyboardEvent,
	type ReactNode
} from 'react';

/** Space between the menu entry and the submenu, in px. */
const GAP = 4;

/** Keeps the submenu off the very edge of the window, in px. */
const MARGIN = 8;

export type MenuFlyoutProps = {
	/** The menu entry it opens from. */
	anchor: HTMLElement | null;
	/** Accessible name of the submenu. */
	label: string;
	/** The editor's `data-theme`, carried over like the menus do. */
	theme?: string | null;
	dir?: 'ltr' | 'rtl';
	children: ReactNode;
};

const clamp = (value: number, min: number, max: number) =>
	Math.max(min, Math.min(value, max));

/**
 * A submenu beside a menu entry: on the entry's end side, or its start side
 * when the window has no room there. Fixed in the viewport, so a menu that
 * scrolls does not clip it. The menu it opens from stays open.
 */
export const MenuFlyout = ({
	anchor,
	label,
	theme,
	dir = 'ltr',
	children
}: MenuFlyoutProps) => {
	const ref = useRef<HTMLDivElement>(null);
	const [place, setPlace] = useState<{ top: number; left: number } | null>(
		null
	);

	useLayoutEffect(() => {
		const flyout = ref.current;
		if (!anchor || !flyout) return;
		const update = () => {
			const rect = anchor.getBoundingClientRect();
			// Beside the menu's own edge, level with the entry.
			const menu =
				anchor.closest('[role="menu"]')?.getBoundingClientRect() ??
				rect;
			const { offsetWidth: width, offsetHeight: height } = flyout;
			const right = menu.right + GAP;
			const left = menu.left - GAP - width;
			const [first, second] =
				dir === 'rtl' ? [left, right] : [right, left];
			const fits = (x: number) =>
				x >= MARGIN && x + width <= window.innerWidth - MARGIN;
			setPlace({
				top: clamp(
					rect.top - GAP,
					MARGIN,
					window.innerHeight - height - MARGIN
				),
				left: fits(first)
					? first
					: fits(second)
						? second
						: clamp(
								first,
								MARGIN,
								window.innerWidth - width - MARGIN
							)
			});
		};
		update();
		// Capturing, so a scroll inside the editor's own box is seen too.
		window.addEventListener('scroll', update, true);
		window.addEventListener('resize', update);
		return () => {
			window.removeEventListener('scroll', update, true);
			window.removeEventListener('resize', update);
		};
	}, [anchor, dir]);

	return (
		<div
			ref={ref}
			role="dialog"
			aria-label={label}
			className="blockleaf-bubble-menu blockleaf-menu-flyout"
			data-theme={theme ?? undefined}
			dir={dir}
			// Placed by a layout effect, before the browser paints, so it never
			// shows at the corner. Not hidden until then: a hidden panel could
			// not take the focus it opens with.
			style={{ top: place?.top ?? 0, left: place?.left ?? 0 }}
			// Its keys are its own; none of them reach the menu behind it.
			onKeyDown={(event: KeyboardEvent<HTMLDivElement>) =>
				event.stopPropagation()
			}
		>
			{children}
		</div>
	);
};
