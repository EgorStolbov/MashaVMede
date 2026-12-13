import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Modal, Button, Segmented, Space } from "antd";
import {
  DesktopOutlined,
  MobileOutlined,
  CloseOutlined,
  ExpandOutlined,
} from "@ant-design/icons";

export type PreviewDevice = "desktop" | "mobile";

const MOBILE = { width: 390, height: 844 };

interface CoursePreviewModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  /** HTML/CSS/JS preview (code editor) */
  srcDoc?: string;
  /** React content (block editor) — rendered inside iframe so @media works */
  children?: React.ReactNode;
}

function withViewportMeta(html: string, width: number | "device-width"): string {
  const content =
    width === "device-width"
      ? "width=device-width, initial-scale=1.0, maximum-scale=1.0"
      : `width=${width}, initial-scale=1.0, maximum-scale=1.0`;
  if (/name=["']viewport["']/i.test(html)) {
    return html.replace(
      /<meta[^>]+name=["']viewport["'][^>]*>/i,
      `<meta name="viewport" content="${content}">`
    );
  }
  return html.replace(
    /<head([^>]*)>/i,
    `<head$1>\n<meta name="viewport" content="${content}">`
  );
}

/** Renders React children into an iframe so CSS media queries use the frame width. */
function PreviewIframePortal({
  width,
  height,
  children,
}: {
  width: number | string;
  height: number | string;
  children: React.ReactNode;
}) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [mountNode, setMountNode] = useState<HTMLElement | null>(null);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    const doc = iframe.contentDocument;
    if (!doc) return;

    doc.open();
    doc.write(`<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head><body class="course-preview-iframe-body"></body></html>`);
    doc.close();

    // Copy stylesheets / style tags so course & ant styles apply, and @media uses iframe width
    const head = doc.head;
    document.querySelectorAll('link[rel="stylesheet"], style').forEach((node) => {
      head.appendChild(node.cloneNode(true));
    });

    const style = doc.createElement("style");
    style.textContent = `
      html, body {
        margin: 0;
        padding: 0;
        height: 100%;
        background: #f1f5f9;
        overflow-x: hidden;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
      }
      body.course-preview-iframe-body {
        padding: 10px 12px 16px;
        box-sizing: border-box;
      }
      .course-content {
        max-width: 100%;
        margin: 0 auto;
      }
      @media (min-width: 701px) {
        body.course-preview-iframe-body { padding: 14px 20px 20px; }
        .course-content { max-width: 900px; }
      }
    `;
    head.appendChild(style);

    setMountNode(doc.body);

    return () => setMountNode(null);
  }, [width, height]);

  return (
    <iframe
      ref={iframeRef}
      title="Предпросмотр курса"
      style={{
        width,
        height,
        border: "none",
        display: "block",
        background: "#fff",
      }}
    >
      {mountNode ? createPortal(children, mountNode) : null}
    </iframe>
  );
}

export default function CoursePreviewModal({
  open,
  onClose,
  title = "Предпросмотр курса",
  srcDoc,
  children,
}: CoursePreviewModalProps) {
  const [device, setDevice] = useState<PreviewDevice>("desktop");
  const [iframeKey, setIframeKey] = useState(0);

  useEffect(() => {
    if (open) setIframeKey((k) => k + 1);
  }, [open, device, srcDoc]);

  const isMobile = device === "mobile";
  const stageH =
    typeof window !== "undefined" ? window.innerHeight - 64 : 800;
  const phoneH = Math.min(MOBILE.height, stageH - 32);
  const phoneW = Math.round(phoneH * (MOBILE.width / MOBILE.height));

  const preparedSrcDoc =
    srcDoc != null
      ? withViewportMeta(srcDoc, isMobile ? phoneW || MOBILE.width : "device-width")
      : undefined;

  return (
    <Modal
      open={open}
      onCancel={onClose}
      footer={null}
      width="100vw"
      style={{ top: 0, maxWidth: "100vw", paddingBottom: 0, margin: 0 }}
      styles={{
        body: {
          height: "calc(100dvh - 56px)",
          padding: 0,
          overflow: "hidden",
          background: "#0f172a",
        },
        content: {
          borderRadius: 0,
          height: "100dvh",
          maxHeight: "100dvh",
          padding: 0,
          overflow: "hidden",
        },
        header: {
          margin: 0,
          padding: "10px 16px",
          borderBottom: "1px solid #e2e8f0",
        },
      }}
      title={
        <div
          className="course-preview-modal-header"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
            minWidth: 0,
          }}
        >
          <span style={{ fontWeight: 700, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {title}
          </span>
          <Space wrap size={8}>
            <Segmented
              value={device}
              onChange={(v) => setDevice(v as PreviewDevice)}
              options={[
                { label: "Компьютер", value: "desktop", icon: <DesktopOutlined /> },
                { label: "Телефон", value: "mobile", icon: <MobileOutlined /> },
              ]}
            />
            <Button type="text" icon={<CloseOutlined />} onClick={onClose}>
              Закрыть
            </Button>
          </Space>
        </div>
      }
      closable={false}
      destroyOnClose
    >
      <div
        className="course-preview-stage"
        style={{
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: isMobile ? 16 : 0,
          boxSizing: "border-box",
          background: isMobile
            ? "radial-gradient(ellipse at center, #1e293b 0%, #0f172a 70%)"
            : "#f1f5f9",
          overflow: "auto",
        }}
      >
        {isMobile ? (
          <div
            className="course-preview-phone"
            style={{
              width: phoneW,
              height: phoneH,
              borderRadius: 28,
              border: "10px solid #111827",
              boxShadow: "0 25px 50px rgba(0,0,0,0.45)",
              overflow: "hidden",
              background: "#fff",
              position: "relative",
              flexShrink: 0,
            }}
          >
            <div
              aria-hidden
              style={{
                position: "absolute",
                top: 6,
                left: "50%",
                transform: "translateX(-50%)",
                width: 72,
                height: 5,
                borderRadius: 100,
                background: "#374151",
                zIndex: 2,
                pointerEvents: "none",
              }}
            />
            {preparedSrcDoc != null ? (
              <iframe
                key={iframeKey}
                srcDoc={preparedSrcDoc}
                sandbox="allow-scripts allow-modals allow-same-origin allow-forms"
                title="Предпросмотр — телефон"
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  display: "block",
                  background: "#fff",
                }}
              />
            ) : (
              <PreviewIframePortal key={iframeKey} width="100%" height="100%">
                <div className="course-content">{children}</div>
              </PreviewIframePortal>
            )}
          </div>
        ) : (
          <div style={{ width: "100%", height: "100%", background: "#fff" }}>
            {preparedSrcDoc != null ? (
              <iframe
                key={iframeKey}
                srcDoc={preparedSrcDoc}
                sandbox="allow-scripts allow-modals allow-same-origin allow-forms"
                title="Предпросмотр — компьютер"
                style={{
                  width: "100%",
                  height: "100%",
                  border: "none",
                  display: "block",
                  background: "#fff",
                }}
              />
            ) : (
              <PreviewIframePortal key={iframeKey} width="100%" height="100%">
                <div className="course-content">{children}</div>
              </PreviewIframePortal>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}

export function FullscreenPreviewButton({
  onClick,
  size = "small",
}: {
  onClick: () => void;
  size?: "small" | "middle";
}) {
  return (
    <Button size={size} icon={<ExpandOutlined />} onClick={onClick}>
      На весь экран
    </Button>
  );
}
