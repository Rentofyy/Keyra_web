import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { WhatsAppFloat } from "@/components/common/whatsapp-float";
import { KEYRA_WHATSAPP_NUMBER, getKeyraWhatsAppUrl } from "@/lib/constants";

describe("WhatsAppFloat", () => {
  it("renders a WhatsApp support link pointing to +91 84465 23969", () => {
    render(<WhatsAppFloat />);
    const link = screen.getByRole("link", {
      name: /chat with keyra support on whatsapp/i,
    });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute("href", getKeyraWhatsAppUrl());
    expect(link.getAttribute("href")).toContain(`https://wa.me/${KEYRA_WHATSAPP_NUMBER}`);
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  });
});
