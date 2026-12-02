import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom/vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import {
  KeyraValueShowcase,
  KeyraWelcomeDialog,
} from "@/components/home/keyra-value-showcase";

vi.mock("next/link", () => ({
  __esModule: true,
  default: ({ children, href, ...props }: any) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  __esModule: true,
  default: ({ src, alt, priority: _priority, ...props }: any) => (
    <img src={src} alt={alt} {...props} />
  ),
}));

describe("KeyraValueShowcase & KeyraWelcomeDialog", () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    HTMLDialogElement.prototype.showModal = vi.fn(function (this: HTMLDialogElement) {
      this.setAttribute("open", "");
    });
    HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
      this.removeAttribute("open");
    });
  });

  it("renders all 5 owner rewards and 4 managed guarantees cleanly on the home screen showcase", () => {
    render(<KeyraValueShowcase />);

    expect(
      screen.getByText(/List Your Property on KEYRA &/i)
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Get More Than Just a Tenant/i)
    ).toBeInTheDocument();

    // 5 rewards
    expect(screen.getByText("Earn Direct Monthly Rent")).toBeInTheDocument();
    expect(screen.getByText("Secure Security Deposit")).toBeInTheDocument();
    expect(screen.getByText("₹500 Instant Wallet Cash")).toBeInTheDocument();
    expect(screen.getByText("₹500 Cashback Once Rented")).toBeInTheDocument();
    expect(screen.getByText("KEYRA Café Treat on Closure")).toBeInTheDocument();

    // 4 managed guarantees
    expect(screen.getByText("Zero Brokerage, Always")).toBeInTheDocument();
    expect(screen.getByText("Move-In & Move-Out Inspection")).toBeInTheDocument();
    expect(screen.getByText("No Owner–Tenant Disputes")).toBeInTheDocument();
    expect(screen.getByText("No Spam Calls, Zero Hassle")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /Explore KEYRA Homes/i })
    ).toBeInTheDocument();
  });

  it("opens welcome dialog on first session visit with exact 5 owner benefit rows and dismisses on Explore click", () => {
    const onDismiss = vi.fn();
    render(<KeyraWelcomeDialog onDismiss={onDismiss} />);

    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalledTimes(1);

    expect(screen.getByText("KEYRA OWNER BENEFITS")).toBeInTheDocument();
    expect(screen.getByText("5 Direct Perks")).toBeInTheDocument();
    expect(screen.getByText("Earn Direct Monthly Rent")).toBeInTheDocument();
    expect(screen.getByText("Secure Security Deposit")).toBeInTheDocument();
    expect(screen.getByText("Move-in & Move-out Inspection")).toBeInTheDocument();
    expect(screen.getByText("No Owner–Tenant Hassle")).toBeInTheDocument();
    expect(screen.getByText("Keyra Rewards & Treats")).toBeInTheDocument();

    expect(
      screen.getByRole("button", { name: /List Your Property on KEYRA Now/i })
    ).toBeInTheDocument();

    const exploreBtn = screen.getByRole("button", { name: /Explore www\.keyra\.in/i });
    expect(exploreBtn).toBeInTheDocument();

    fireEvent.click(exploreBtn);

    expect(HTMLDialogElement.prototype.close).toHaveBeenCalledTimes(1);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem("keyra_welcome_showcase_seen")).toBe("1");
  });
});
