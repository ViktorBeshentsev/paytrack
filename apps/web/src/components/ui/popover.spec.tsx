import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Popover } from "./popover";

/**
 * jsdom doesn't run real layout, so `getBoundingClientRect`/`offsetWidth`
 * always report 0. Stub them per-test to simulate a trigger positioned at a
 * given spot within a given viewport width, matching what the component
 * actually reads (see `popover.tsx`'s collision-avoidance `useLayoutEffect`).
 */
function stubViewport({
  innerWidth,
  triggerRect,
  panelWidth,
}: {
  innerWidth: number;
  triggerRect: { left: number; right: number; bottom: number };
  panelWidth: number;
}) {
  vi.spyOn(window, "innerWidth", "get").mockReturnValue(innerWidth);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    left: triggerRect.left,
    right: triggerRect.right,
    bottom: triggerRect.bottom,
    top: 0,
    width: triggerRect.right - triggerRect.left,
    height: 40,
    x: triggerRect.left,
    y: 0,
    toJSON: () => ({}),
  });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(panelWidth);
}

function getPanel() {
  const content = screen.getByText("Panel content");
  // The panel is the styled/positioned div wrapping the content, one level up.
  return content.parentElement as HTMLElement;
}

describe("Popover", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders the trigger and keeps the panel closed by default", () => {
    render(
      <Popover trigger={<span>Open menu</span>}>
        <div>Panel content</div>
      </Popover>,
    );

    expect(screen.getByText("Open menu")).toBeInTheDocument();
    expect(screen.queryByText("Panel content")).not.toBeInTheDocument();
  });

  it("opens the panel on trigger click and closes it on a second click", async () => {
    const user = userEvent.setup();
    render(
      <Popover trigger={<span>Open menu</span>}>
        <div>Panel content</div>
      </Popover>,
    );

    await user.click(screen.getByText("Open menu"));
    expect(screen.getByText("Panel content")).toBeInTheDocument();

    await user.click(screen.getByText("Open menu"));
    expect(screen.queryByText("Panel content")).not.toBeInTheDocument();
  });

  it("closes when clicking outside the panel", async () => {
    const user = userEvent.setup();
    render(
      <div>
        <Popover trigger={<span>Open menu</span>}>
          <div>Panel content</div>
        </Popover>
        <button type="button">Outside</button>
      </div>,
    );

    await user.click(screen.getByText("Open menu"));
    expect(screen.getByText("Panel content")).toBeInTheDocument();

    fireEvent.pointerDown(screen.getByText("Outside"));
    expect(screen.queryByText("Panel content")).not.toBeInTheDocument();
  });

  it("closes when Escape is pressed", async () => {
    const user = userEvent.setup();
    render(
      <Popover trigger={<span>Open menu</span>}>
        <div>Panel content</div>
      </Popover>,
    );

    await user.click(screen.getByText("Open menu"));
    expect(screen.getByText("Panel content")).toBeInTheDocument();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText("Panel content")).not.toBeInTheDocument();
  });

  describe("viewport collision avoidance", () => {
    it("clamps align=\"end\" to the left margin when the ideal left would be off-screen left", async () => {
      // triggerRect.right = 20, panelWidth = 320 -> idealLeft = -300, well
      // below the 16px margin.
      stubViewport({
        innerWidth: 375,
        triggerRect: { left: 0, right: 20, bottom: 60 },
        panelWidth: 320,
      });
      const user = userEvent.setup();
      render(
        <Popover trigger={<span>Open menu</span>} align="end">
          <div>Panel content</div>
        </Popover>,
      );

      await user.click(screen.getByText("Open menu"));

      const panel = getPanel();
      expect(panel.style.position).toBe("fixed");
      expect(panel.style.left).toBe("16px");
    });

    it("clamps align=\"start\" to the right-hand bound when the ideal left would overflow right", async () => {
      // triggerRect.left = 300, panelWidth = 320, innerWidth = 375 ->
      // idealLeft = 300, upper bound = 375 - 320 - 16 = 39.
      stubViewport({
        innerWidth: 375,
        triggerRect: { left: 300, right: 340, bottom: 60 },
        panelWidth: 320,
      });
      const user = userEvent.setup();
      render(
        <Popover trigger={<span>Open menu</span>} align="start">
          <div>Panel content</div>
        </Popover>,
      );

      await user.click(screen.getByText("Open menu"));

      const panel = getPanel();
      expect(panel.style.position).toBe("fixed");
      expect(panel.style.left).toBe("39px");
    });

    it("uses the unclamped ideal left for align=\"start\" when it already fits in bounds", async () => {
      // triggerRect.left = 25, well within [16, 39] -> no clamping applied.
      stubViewport({
        innerWidth: 375,
        triggerRect: { left: 25, right: 65, bottom: 60 },
        panelWidth: 320,
      });
      const user = userEvent.setup();
      render(
        <Popover trigger={<span>Open menu</span>} align="start">
          <div>Panel content</div>
        </Popover>,
      );

      await user.click(screen.getByText("Open menu"));

      const panel = getPanel();
      expect(panel.style.left).toBe("25px");
    });

    it("uses the unclamped ideal left for align=\"end\" when it already fits in bounds", async () => {
      // triggerRect.right = 340, panelWidth = 320 -> idealLeft = 20, within
      // [16, 39].
      stubViewport({
        innerWidth: 375,
        triggerRect: { left: 300, right: 340, bottom: 60 },
        panelWidth: 320,
      });
      const user = userEvent.setup();
      render(
        <Popover trigger={<span>Open menu</span>} align="end">
          <div>Panel content</div>
        </Popover>,
      );

      await user.click(screen.getByText("Open menu"));

      const panel = getPanel();
      expect(panel.style.left).toBe("20px");
    });
  });
});
