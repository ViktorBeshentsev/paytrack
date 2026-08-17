import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ServiceLogo } from "./ServiceLogo";

describe("ServiceLogo", () => {
  it("renders an img pointed at the Google favicon endpoint for the given domain", () => {
    const { container } = render(<ServiceLogo domain="netflix.com" name="Netflix" size={20} />);

    const img = container.querySelector("img");
    expect(img).toHaveAttribute(
      "src",
      "https://www.google.com/s2/favicons?domain=netflix.com&sz=40",
    );
  });

  it("falls back to an initial-letter badge when the image fails to load", () => {
    const { container } = render(<ServiceLogo domain="netflix.com" name="Netflix" />);

    const img = container.querySelector("img")!;
    fireEvent.error(img);

    expect(screen.getByText("N")).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });

  it("renders the initial-letter badge directly when no domain is given", () => {
    const { container } = render(<ServiceLogo name="Custom Service" />);

    expect(screen.getByText("C")).toBeInTheDocument();
    expect(container.querySelector("img")).not.toBeInTheDocument();
  });
});
