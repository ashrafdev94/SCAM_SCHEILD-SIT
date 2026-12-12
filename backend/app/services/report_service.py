"""PDF report generation with ReportLab (no external service)."""
from __future__ import annotations

import csv
import io
from datetime import datetime, timezone
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.security import redact_sensitive_text
from app.models.analysis import Analysis

RISK_COLORS = {
    "LOW": colors.HexColor("#10b981"),
    "MEDIUM": colors.HexColor("#f59e0b"),
    "HIGH": colors.HexColor("#f97316"),
    "CRITICAL": colors.HexColor("#ef4444"),
}


def build_report(analysis: Analysis, owner_email: str) -> bytes:
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(
        buffer, pagesize=A4, leftMargin=18 * mm, rightMargin=18 * mm,
        topMargin=16 * mm, bottomMargin=16 * mm, title=f"ScamShield AI Report {analysis.public_id}",
    )
    styles = getSampleStyleSheet()
    title = ParagraphStyle("Title2", parent=styles["Title"], fontSize=20, textColor=colors.HexColor("#0b1d3a"))
    h2 = ParagraphStyle("H2", parent=styles["Heading2"], fontSize=12, spaceBefore=10, spaceAfter=4)
    body = ParagraphStyle("Body2", parent=styles["BodyText"], fontSize=9.5, leading=13)
    small = ParagraphStyle("Small", parent=styles["BodyText"], fontSize=8, textColor=colors.HexColor("#64748b"))

    story = [
        Paragraph("SCAMSHIELD AI", title),
        Paragraph("Intelligence That Protects. Security That Empowers.", body),
        Spacer(1, 6),
        Paragraph(f"Analysis report · {escape(analysis.public_id)}", h2),
    ]
    if (analysis.meta or {}).get("demo_data"):
        story.append(Paragraph("<b>DEMONSTRATION DATA</b> — this report was produced from a sample for a demo.", body))

    created = analysis.created_at
    rows = [
        ["Analysis ID", analysis.public_id],
        ["Date and time (UTC)", created.strftime("%Y-%m-%d %H:%M:%S")],
        ["Owner", owner_email],
        ["Analysis type", analysis.analysis_type.upper()],
        ["Classification", analysis.classification.replace("_", " ").title()],
        ["Risk level", analysis.risk_level],
        ["Risk score", f"{analysis.risk_score:.1f} / 100"],
        ["Category", analysis.category or "Not determined"],
        ["Model confidence", f"{analysis.model_confidence:.2f}" if analysis.model_confidence is not None else "Not available"],
        ["Model version", analysis.model_version or "Rules only"],
    ]
    table = Table([[Paragraph(f"<b>{escape(k)}</b>", body), Paragraph(escape(str(v)), body)] for k, v in rows], colWidths=[50 * mm, 120 * mm])
    table.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#dbe4f0")),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5fb")),
                ("TEXTCOLOR", (1, 5), (1, 5), RISK_COLORS.get(analysis.risk_level, colors.black)),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )
    story += [table, Spacer(1, 8), Paragraph("Assessment", h2), Paragraph(escape(analysis.explanation), body)]

    story.append(Paragraph("Detected indicators", h2))
    if analysis.indicators:
        for ind in analysis.indicators:
            story.append(
                Paragraph(
                    f"<b>{escape(ind.rule_id)}</b> · {escape(ind.severity.upper())} · {escape(ind.indicator_type)}<br/>"
                    f"{escape(ind.explanation)}<br/><i>Evidence: {escape(ind.evidence)}</i>",
                    body,
                )
            )
            story.append(Spacer(1, 3))
    else:
        story.append(Paragraph("No specific fraud indicators were detected.", body))

    story.append(Paragraph("Recommended actions", h2))
    for rec in analysis.recommendations or []:
        story.append(Paragraph(f"• {escape(rec)}", body))

    story.append(Paragraph("Submitted content", h2))
    content = analysis.transcript if analysis.analysis_type == "audio" else analysis.content
    if content:
        label = "Transcript (from audio)" if analysis.analysis_type == "audio" else "Submitted content"
        story.append(Paragraph(f"<b>{label}</b>", body))
        safe_content = redact_sensitive_text(content)
        story.append(Paragraph(escape(safe_content).replace("\n", "<br/>"), body))
    else:
        story.append(Paragraph("No content stored.", body))

    limitations = (analysis.meta or {}).get("limitations") or []
    story.append(Paragraph("Limitations", h2))
    for item in limitations:
        story.append(Paragraph(f"• {escape(str(item))}", body))
    story += [
        Spacer(1, 8),
        Paragraph(
            "ScamShield AI provides an automated risk assessment. It cannot guarantee that every scam is "
            "detected, or that content is safe. Do not act on financial instructions without independent "
            "verification. Report cyber fraud in India at cybercrime.gov.in or helpline 1930.",
            small,
        ),
        Paragraph(
            f"Generated {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M UTC')} · ScamShield AI",
            small,
        ),
    ]

    doc.build(story)
    return buffer.getvalue()


def build_history_csv(analyses: list[Analysis]) -> str:
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(
        [
            "public_id",
            "created_at",
            "analysis_type",
            "classification",
            "risk_level",
            "risk_score",
            "model_confidence",
            "category",
            "explanation",
            "preview_redacted",
        ]
    )
    for item in analyses:
        raw_preview = item.transcript if item.analysis_type == "audio" else item.content
        safe_preview = redact_sensitive_text(raw_preview or "")[:200].replace("\n", " ")
        writer.writerow(
            [
                item.public_id,
                item.created_at.strftime("%Y-%m-%d %H:%M:%S"),
                item.analysis_type,
                item.classification,
                item.risk_level,
                f"{item.risk_score:.1f}",
                f"{item.model_confidence:.4f}" if item.model_confidence is not None else "",
                item.category or "",
                item.explanation,
                safe_preview,
            ]
        )
    return buf.getvalue()
