import React, { useState, useRef } from "react";
import "./App.css";

// ── Small icon components ────────────────────────────────────────────────────
const Icon = ({ d, size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    {typeof d === "string" ? <path d={d} /> : d}
  </svg>
);

const SendIcon = () => <Icon d={<><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></>} />;
const SparkIcon = () => <Icon d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />;
const UploadIcon = () => <Icon size={32} d={<><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="12" x2="12" y2="18"/><polyline points="9 15 12 12 15 15"/></>} />;
const CheckIcon = () => <Icon d="M20 6L9 17l-5-5" size={20} />;
const MailIcon = () => <Icon d={<><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></>} />;
const RefreshIcon = () => <Icon d="M23 4v6h-6M1 20v-6h6M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15" />;

// ── Step tracker ─────────────────────────────────────────────────────────────
function StepDot({ num, status, label, sublabel }) {
  return (
    <div className="step">
      <div className={`step-num ${status}`}>
        {status === "done" ? <CheckIcon /> : num}
      </div>
      <div className="step-label">
        <strong>{label}</strong>
        {sublabel}
      </div>
    </div>
  );
}

// ── Main App ─────────────────────────────────────────────────────────────────
export default function App() {
  const [form, setForm] = useState({
    myName: "", myEmail: "", recruiterName: "",
    recruiterEmail: "", roleInfo: "",
  });
  const [resume, setResume] = useState(null);
  const [emailBody, setEmailBody] = useState("");
  const [emailSubject, setEmailSubject] = useState("");
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState(null); // {type:"success"|"error", msg}
  const [previewUrl, setPreviewUrl] = useState(null);
  const fileRef = useRef();

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // ── Step statuses
  const s1 = form.myName && form.myEmail ? "done" : "active";
  const s2 = form.recruiterEmail ? "done" : form.myName && form.myEmail ? "active" : "";
  const s3 = resume ? "done" : form.recruiterEmail ? "active" : "";
  const s4 = emailBody ? "active" : "";

  // ── Generate email via Anthropic API (proxied through CRA proxy → backend)
  async function generateEmail() {
    if (!form.myName || !form.myEmail) {
      showToast("error", "Please enter your name and email first.");
      return;
    }
    setGenerating(true);
    setEmailBody("");
    setEmailSubject("");
    try {
      const prompt = `Write a professional, warm, and concise job application email.

Candidate name: ${form.myName}
Candidate email: ${form.myEmail}
Recruiter name: ${form.recruiterName || "the recruiter"}
${form.roleInfo ? "Applying for: " + form.roleInfo : ""}

Rules:
- First line must be exactly: Subject: <your subject here>
- Blank line after subject
- Then the email body
- Greeting: "Dear ${form.recruiterName || "Hiring Team"},"
- 3 short paragraphs: intro/interest, skills pitch, call to action
- Sign off: "Best regards,\\n${form.myName}\\n${form.myEmail}"
- No placeholder brackets — use real values
- Under 180 words in body`;

      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 600,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      const text = data.content.map((b) => b.text || "").join("");
      const lines = text.split("\n");
      let subj = "", bodyLines = [], found = false;
      for (const line of lines) {
        if (!found && line.startsWith("Subject:")) {
          subj = line.replace("Subject:", "").trim();
          found = true;
        } else if (found) bodyLines.push(line);
      }
      if (bodyLines[0] === "") bodyLines.shift();
      setEmailSubject(subj || `Application${form.roleInfo ? " – " + form.roleInfo : ""}`);
      setEmailBody(bodyLines.join("\n").trim());
    } catch (e) {
      showToast("error", "Could not generate template. Check your API key.");
    } finally {
      setGenerating(false);
    }
  }

  // ── Send via backend
  async function sendEmail() {
    if (!form.myName || !form.myEmail || !form.recruiterEmail) {
      showToast("error", "Please fill in all required fields.");
      return;
    }
    if (!emailBody) {
      showToast("error", "Please generate the email template first.");
      return;
    }
    setSending(true);
    try {
      const fd = new FormData();
      fd.append("senderName", form.myName);
      fd.append("senderEmail", form.myEmail);
      fd.append("recruiterEmail", form.recruiterEmail);
      fd.append("subject", emailSubject);
      fd.append("body", emailBody);
      if (resume) fd.append("resume", resume);

      const res = await fetch("/api/send-email", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Send failed");
      showToast("success", "Email sent successfully!");
      if (data.previewUrl) setPreviewUrl(data.previewUrl);
    } catch (e) {
      showToast("error", e.message);
    } finally {
      setSending(false);
    }
  }

  function showToast(type, msg) {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 5000);
  }

  function handleFile(e) {
    const f = e.target.files[0];
    if (f) setResume(f);
  }

  return (
    <div className="page">
      {/* ── Sidebar ── */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <div className="logo-icon"><MailIcon /></div>
          <span className="logo-text">MailHire</span>
        </div>
        <div>
          <h1 className="sidebar-heading">Land your next <em>role</em> with the right email.</h1>
          <p className="sidebar-sub">AI-crafted outreach — sent directly to recruiters, with your resume attached.</p>
        </div>
        <div className="steps">
          <StepDot num="1" status={s1} label="Your Details" sublabel="Name and sender email" />
          <StepDot num="2" status={s2} label="Recruiter Info" sublabel="Who are you reaching out to?" />
          <StepDot num="3" status={s3} label="Attach Resume" sublabel="Upload your PDF or DOCX" />
          <StepDot num="4" status={s4} label="Preview & Send" sublabel="Review before it goes out" />
        </div>
        <div className="sidebar-badge">
          <div className="badge-dot" />
          <span>Powered by Claude AI + Nodemailer</span>
        </div>
      </aside>

      {/* ── Main Form ── */}
      <main className="main">
        <p className="section-tag">Job Application</p>
        <h2 className="form-title">Compose your outreach</h2>
        <p className="form-sub">Fill in the fields, generate your template, and send — all in one place.</p>

        <div className="field-row">
          <Field label="Your Full Name" required>
            <input type="text" placeholder="e.g. Priya Sharma" value={form.myName} onChange={set("myName")} />
          </Field>
          <Field label="Your Email (Sender)" required>
            <input type="email" placeholder="you@example.com" value={form.myEmail} onChange={set("myEmail")} />
          </Field>
        </div>
        <div className="field-row">
          <Field label="Recruiter's Name">
            <input type="text" placeholder="e.g. Alex Johnson" value={form.recruiterName} onChange={set("recruiterName")} />
          </Field>
          <Field label="Recruiter's Email (Receiver)" required>
            <input type="email" placeholder="recruiter@company.com" value={form.recruiterEmail} onChange={set("recruiterEmail")} />
          </Field>
        </div>
        <Field label="Role & Company" hint="Helps personalise your email">
          <input type="text" placeholder="e.g. Frontend Engineer at Razorpay" value={form.roleInfo} onChange={set("roleInfo")} />
        </Field>

        {/* Resume upload */}
        <Field label="Resume">
          <div className={`file-drop ${resume ? "has-file" : ""}`} onClick={() => fileRef.current.click()}>
            <UploadIcon />
            <span className="file-drop-label">{resume ? "Resume attached" : "Click or drag to upload"}</span>
            <span className="file-name">{resume ? `${resume.name} (${Math.round(resume.size / 1024)} KB)` : "PDF, DOCX — up to 5 MB"}</span>
          </div>
          <input ref={fileRef} type="file" accept=".pdf,.doc,.docx" style={{ display: "none" }} onChange={handleFile} />
        </Field>

        {/* Actions */}
        <div className="btn-row">
          <button className="btn-gen" onClick={generateEmail} disabled={generating}>
            {generating ? <Spinner /> : <SparkIcon />}
            {generating ? "Generating…" : "Generate Template"}
          </button>
        </div>

        {/* Preview */}
        {(generating || emailBody) && (
          <div className="preview-card">
            <div className="preview-top">
              <span className="preview-label">Email Preview</span>
              <span className={`status-chip ${emailBody ? "ready" : "draft"}`}>
                {generating ? "Generating…" : "Ready to send"}
              </span>
            </div>
            {emailBody && (
              <div className="preview-meta">
                <MetaRow label="From" val={form.myEmail || "—"} />
                <MetaRow label="To" val={form.recruiterEmail || "—"} />
                <MetaRow label="Subject" val={emailSubject} />
                {resume && <MetaRow label="Attach" val={resume.name} />}
              </div>
            )}
            <div className="preview-body">
              {generating
                ? [1, 2, 3, 4, 5].map((i) => <div key={i} className={`skel skel-${i}`} />)
                : emailBody}
            </div>
            {emailBody && (
              <button className="btn-regen" onClick={generateEmail}>
                <RefreshIcon /> Regenerate
              </button>
            )}
          </div>
        )}

        {/* Send */}
        {emailBody && (
          <div className="btn-row" style={{ marginTop: "1rem" }}>
            <button className="btn-send" onClick={sendEmail} disabled={sending}>
              {sending ? <Spinner white /> : <SendIcon />}
              {sending ? "Sending…" : "Send Application Email"}
            </button>
          </div>
        )}

        {/* Ethereal preview link */}
        {previewUrl && (
          <a className="preview-link" href={previewUrl} target="_blank" rel="noreferrer">
            📬 View sent email in Ethereal inbox →
          </a>
        )}
      </main>

      {/* Toast */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === "success" ? <CheckIcon /> : "⚠"}
          <div>
            <strong>{toast.type === "success" ? "Email sent!" : "Error"}</strong>
            <div style={{ fontSize: "0.78rem", marginTop: 2, opacity: 0.9 }}>{toast.msg}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function Field({ label, required, hint, children }) {
  return (
    <div className="field-group">
      <label>{label}{required && <span className="req">*</span>}</label>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </div>
  );
}

function MetaRow({ label, val }) {
  return (
    <div className="meta-row">
      <span className="meta-key">{label}</span>
      <span className="meta-val">{val}</span>
    </div>
  );
}

function Spinner({ white }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
      stroke={white ? "#fff" : "currentColor"} strokeWidth="2"
      style={{ animation: "spin 0.8s linear infinite" }}>
      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
      <path d="M12 2a10 10 0 0 1 10 10" />
    </svg>
  );
}
