import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";
import { Input } from "./Field";
import { ConfirmDialog, Modal } from "./Modal";
import { PriorityBadge, StatusBadge } from "./Badge";
import { ProgressBar } from "./Layout";

describe("Button", () => {
  it("fires onClick and is disabled while loading", async () => {
    const onClick = vi.fn();
    const { rerender } = render(<Button onClick={onClick}>Save</Button>);
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onClick).toHaveBeenCalledTimes(1);
    rerender(<Button onClick={onClick} loading>Save</Button>);
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
  it("defaults to type=button so it never submits a form by accident", () => {
    render(<Button>Go</Button>);
    expect(screen.getByRole("button")).toHaveAttribute("type", "button");
  });
});

describe("Input", () => {
  it("links label, value and error message accessibly", () => {
    render(<Input label="Email" error="Enter a valid email address" defaultValue="x" />);
    const input = screen.getByLabelText("Email");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a valid email address");
    expect(input).toHaveAccessibleDescription("Enter a valid email address");
  });
});

describe("Modal / ConfirmDialog", () => {
  it("renders nothing when closed and closes on Escape", async () => {
    const onClose = vi.fn();
    const { rerender } = render(<Modal open={false} onClose={onClose} title="Hello">body</Modal>);
    expect(screen.queryByRole("dialog")).toBeNull();
    rerender(<Modal open onClose={onClose} title="Hello">body</Modal>);
    expect(screen.getByRole("dialog", { name: "Hello" })).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
  it("confirms and cancels", async () => {
    const onConfirm = vi.fn();
    const onClose = vi.fn();
    render(<ConfirmDialog open onClose={onClose} onConfirm={onConfirm} title="Delete?" message="Sure?" confirmLabel="Delete it" />);
    await userEvent.click(screen.getByRole("button", { name: "Delete it" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("badges and progress", () => {
  it("shows readable labels", () => {
    render(<><StatusBadge status="IN_REVIEW" /><PriorityBadge priority="URGENT" /></>);
    expect(screen.getByText("In review")).toBeInTheDocument();
    expect(screen.getByText("Urgent")).toBeInTheDocument();
  });
  it("exposes progress to assistive tech", () => {
    render(<ProgressBar value={40} label="Website" />);
    expect(screen.getByRole("progressbar", { name: "Website" })).toHaveAttribute("aria-valuenow", "40");
  });
});
