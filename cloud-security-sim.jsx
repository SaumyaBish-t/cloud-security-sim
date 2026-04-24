import { useState, useEffect, useRef } from "react";

const COLORS = {
  bg: "#0a0e1a",
  panel: "#0f1524",
  border: "#1e2d45",
  accent: "#f90",
  accentDim: "#b36a00",
  green: "#00e676",
  red: "#ff1744",
  blue: "#40c4ff",
  text: "#c9d6e3",
  muted: "#5a7a99",
  termBg: "#060d14",
};

const USERS = {
  AdminUser: {
    role: "AdministratorAccess",
    permissions: ["ec2:*", "s3:*", "iam:*", "rds:*"],
    color: COLORS.accent,
    icon: "👑",
  },
  NormalUser: {
    role: "S3ReadOnlyAccess",
    permissions: ["s3:GetObject", "s3:ListBucket"],
    color: COLORS.blue,
    icon: "👤",
  },
};

const SG_RULES = [
  { port: 22, proto: "SSH", source: "203.0.113.5/32", label: "Your IP only", allowed: true },
  { port: 80, proto: "HTTP", source: "0.0.0.0/0", label: "All IPs", allowed: true },
  { port: 443, proto: "HTTPS", source: "0.0.0.0/0", label: "All IPs", allowed: true },
  { port: 3306, proto: "MySQL", source: "10.0.0.0/8", label: "VPC only", allowed: false },
];

const S3_ACTIONS = {
  AdminUser: [
    { label: "List bucket contents", action: "s3:ListBucket", expectPass: true },
    { label: "Download file", action: "s3:GetObject", expectPass: true },
    { label: "Upload file", action: "s3:PutObject", expectPass: true },
    { label: "Delete object", action: "s3:DeleteObject", expectPass: true },
    { label: "Delete bucket", action: "s3:DeleteBucket", expectPass: true },
  ],
  NormalUser: [
    { label: "List bucket contents", action: "s3:ListBucket", expectPass: true },
    { label: "Download file", action: "s3:GetObject", expectPass: true },
    { label: "Upload file", action: "s3:PutObject", expectPass: false },
    { label: "Delete object", action: "s3:DeleteObject", expectPass: false },
    { label: "Delete bucket", action: "s3:DeleteBucket", expectPass: false },
  ],
};

const S3_PUBLIC_ACTION = { label: "Public URL access (anonymous)", user: "Public", action: "Public GET" };

const EC2_ACTIONS = {
  AdminUser: [
    { label: "Launch new EC2 instance", action: "ec2:RunInstances", expectPass: true },
    { label: "Describe instances", action: "ec2:DescribeInstances", expectPass: true },
    { label: "Stop instance", action: "ec2:StopInstances", expectPass: true },
    { label: "Terminate instance", action: "ec2:TerminateInstances", expectPass: true },
  ],
  NormalUser: [
    { label: "Launch new EC2 instance", action: "ec2:RunInstances", expectPass: false },
    { label: "Describe instances", action: "ec2:DescribeInstances", expectPass: false },
    { label: "Stop instance", action: "ec2:StopInstances", expectPass: false },
    { label: "Terminate instance", action: "ec2:TerminateInstances", expectPass: false },
  ],
};

function Tag({ children, color }) {
  return (
    <span style={{
      background: color + "22",
      border: `1px solid ${color}55`,
      color,
      fontSize: 10,
      padding: "1px 7px",
      borderRadius: 3,
      fontFamily: "monospace",
      letterSpacing: 0.5,
    }}>{children}</span>
  );
}

function Panel({ title, icon, children, style }) {
  return (
    <div style={{
      background: COLORS.panel,
      border: `1px solid ${COLORS.border}`,
      borderRadius: 8,
      padding: "16px 18px",
      ...style,
    }}>
      {title && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, borderBottom: `1px solid ${COLORS.border}`, paddingBottom: 10 }}>
          <span style={{ fontSize: 16 }}>{icon}</span>
          <span style={{ color: COLORS.accent, fontFamily: "monospace", fontSize: 13, fontWeight: 700, letterSpacing: 1, textTransform: "uppercase" }}>{title}</span>
        </div>
      )}
      {children}
    </div>
  );
}

function StatusBadge({ pass }) {
  return (
    <span style={{
      background: pass ? COLORS.green + "22" : COLORS.red + "22",
      border: `1px solid ${pass ? COLORS.green : COLORS.red}55`,
      color: pass ? COLORS.green : COLORS.red,
      fontSize: 11,
      padding: "2px 10px",
      borderRadius: 4,
      fontFamily: "monospace",
      fontWeight: 700,
    }}>
      {pass ? "✓ ALLOWED" : "✗ DENIED"}
    </span>
  );
}

function TermLog({ logs }) {
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [logs]);

  return (
    <div style={{
      background: COLORS.termBg,
      border: `1px solid ${COLORS.border}`,
      borderRadius: 6,
      padding: "12px 14px",
      fontFamily: "monospace",
      fontSize: 12,
      minHeight: 130,
      maxHeight: 200,
      overflowY: "auto",
      color: COLORS.text,
    }}>
      {logs.length === 0 && <span style={{ color: COLORS.muted }}>// Action logs will appear here...</span>}
      {logs.map((l, i) => (
        <div key={i} style={{ marginBottom: 3, lineHeight: 1.6 }}>
          <span style={{ color: COLORS.muted }}>[{l.time}] </span>
          <span style={{ color: l.type === "success" ? COLORS.green : l.type === "error" ? COLORS.red : COLORS.blue }}>
            {l.type === "success" ? "✓" : l.type === "error" ? "✗" : "→"} {l.msg}
          </span>
        </div>
      ))}
      <div ref={endRef} />
    </div>
  );
}

function ActionButton({ label, onClick, user }) {
  const u = USERS[user] || null;
  return (
    <button
      onClick={onClick}
      style={{
        display: "flex",
        alignItems: "center",
        gap: 8,
        background: "#0f1a2a",
        border: `1px solid ${COLORS.border}`,
        color: COLORS.text,
        padding: "8px 12px",
        borderRadius: 5,
        cursor: "pointer",
        fontSize: 12,
        fontFamily: "monospace",
        textAlign: "left",
        transition: "border-color 0.2s",
        width: "100%",
      }}
      onMouseEnter={e => e.currentTarget.style.borderColor = COLORS.accent}
      onMouseLeave={e => e.currentTarget.style.borderColor = COLORS.border}
    >
      {u && <span style={{ color: u.color }}>{u.icon}</span>}
      {label}
    </button>
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState("iam");
  const [logs, setLogs] = useState([]);
  const [activeUser, setActiveUser] = useState("AdminUser");
  const [results, setResults] = useState({});
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [mfaVerified, setMfaVerified] = useState(false);
  const [mfaInput, setMfaInput] = useState("");
  const [mfaError, setMfaError] = useState(false);
  const [ec2State, setEc2State] = useState("stopped");
  const [bucketPublic, setBucketPublic] = useState(false);

  const now = () => new Date().toLocaleTimeString("en-IN", { hour12: false });

  const log = (msg, type = "info") => {
    setLogs(prev => [...prev.slice(-49), { time: now(), msg, type }]);
  };

  const simulate = (action, expectPass, context) => {
    const key = context + action;
    const result = expectPass;
    setResults(prev => ({ ...prev, [key]: result }));
    if (result) {
      log(`${context} → ${action} — Access Granted`, "success");
    } else {
      log(`${context} → ${action} — Access Denied [UnauthorizedOperation]`, "error");
    }
    return result;
  };

  const switchUser = (u) => {
    setActiveUser(u);
    setMfaVerified(false);
    setResults({});
    setEc2State("stopped");
    log(`─── Session switched to ${u} (${USERS[u].role}) ─── All results reset.`, "info");
  };

  const verifyMFA = () => {
    if (mfaInput === "123456") {
      setMfaVerified(true);
      setMfaError(false);
      log("MFA token verified — session elevated (AdminUser)", "success");
    } else {
      setMfaError(true);
      log("MFA verification failed — invalid token", "error");
    }
  };

  const TABS = [
    { id: "iam", label: "IAM", icon: "🔑" },
    { id: "ec2", label: "EC2 & SG", icon: "🖥️" },
    { id: "s3", label: "S3 Storage", icon: "🪣" },
    { id: "mfa", label: "MFA", icon: "🛡️" },
    { id: "arch", label: "Architecture", icon: "🏗️" },
  ];

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", color: COLORS.text, fontFamily: "'Courier New', monospace", padding: "20px 24px" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 22 }}>☁️</span>
            <h1 style={{ margin: 0, fontSize: 20, color: COLORS.accent, letterSpacing: 2, fontWeight: 900, textTransform: "uppercase" }}>
              AWS Cloud Security Simulation
            </h1>
          </div>
          <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 4, letterSpacing: 1 }}>
            IAM · Security Groups · S3 Policies · MFA · Defense in Depth
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 11, color: COLORS.muted }}>Active Session:</span>
          <div style={{ display: "flex", gap: 6 }}>
            {Object.keys(USERS).map(u => (
              <button
                key={u}
                onClick={() => switchUser(u)}
                style={{
                  background: activeUser === u ? COLORS.accent + "22" : "transparent",
                  border: `1px solid ${activeUser === u ? COLORS.accent : COLORS.border}`,
                  color: activeUser === u ? COLORS.accent : COLORS.muted,
                  padding: "5px 12px",
                  borderRadius: 4,
                  cursor: "pointer",
                  fontSize: 11,
                  fontFamily: "monospace",
                }}
              >
                {USERS[u].icon} {u}
              </button>
            ))}
          </div>
          {mfaEnabled && (
            <Tag color={mfaVerified ? COLORS.green : COLORS.red}>
              {mfaVerified ? "MFA ✓" : "MFA REQUIRED"}
            </Tag>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 16, borderBottom: `1px solid ${COLORS.border}`, paddingBottom: 0 }}>
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              background: "transparent",
              border: "none",
              borderBottom: `2px solid ${activeTab === t.id ? COLORS.accent : "transparent"}`,
              color: activeTab === t.id ? COLORS.accent : COLORS.muted,
              padding: "8px 16px",
              cursor: "pointer",
              fontSize: 12,
              fontFamily: "monospace",
              letterSpacing: 0.5,
              marginBottom: -1,
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* IAM Tab */}
      {activeTab === "iam" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {Object.entries(USERS).map(([name, u]) => (
            <Panel key={name} title={`${name}`} icon={u.icon} style={{ borderColor: activeUser === name ? u.color + "66" : COLORS.border }}>
              <div style={{ marginBottom: 10, display: "flex", gap: 6, flexWrap: "wrap" }}>
                <Tag color={u.color}>Role: {u.role}</Tag>
                {activeUser === name && <Tag color={COLORS.green}>ACTIVE SESSION</Tag>}
              </div>
              <div style={{ fontSize: 11, color: COLORS.muted, marginBottom: 8 }}>Attached Policies:</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 4, marginBottom: 14 }}>
                {u.permissions.map(p => (
                  <div key={p} style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                    <span style={{ color: COLORS.green }}>✓</span>
                    <code style={{ color: name === "AdminUser" ? COLORS.accent : COLORS.blue, fontSize: 11 }}>{p}</code>
                  </div>
                ))}
                {name === "NormalUser" && (
                  <>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                      <span style={{ color: COLORS.red }}>✗</span>
                      <code style={{ color: COLORS.muted }}>ec2:* (denied)</code>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                      <span style={{ color: COLORS.red }}>✗</span>
                      <code style={{ color: COLORS.muted }}>s3:PutObject (denied)</code>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11 }}>
                      <span style={{ color: COLORS.red }}>✗</span>
                      <code style={{ color: COLORS.muted }}>iam:* (denied)</code>
                    </div>
                  </>
                )}
              </div>
              <div style={{ background: "#060d14", border: `1px solid ${COLORS.border}`, borderRadius: 4, padding: "10px 12px", fontSize: 11 }}>
                <div style={{ color: COLORS.muted, marginBottom: 4 }}># AWS CLI equivalent</div>
                {name === "AdminUser" ? (
                  <code style={{ color: COLORS.accent }}>
                    aws iam attach-user-policy<br />
                    --policy-arn arn:aws:iam::aws:policy/<br />
                    AdministratorAccess
                  </code>
                ) : (
                  <code style={{ color: COLORS.blue }}>
                    aws iam attach-user-policy<br />
                    --policy-arn arn:aws:iam::aws:policy/<br />
                    AmazonS3ReadOnlyAccess
                  </code>
                )}
              </div>
            </Panel>
          ))}
          <div style={{ gridColumn: "1 / -1" }}>
            <Panel title="Principle of Least Privilege" icon="⚖️">
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, fontSize: 12 }}>
                {[
                  { title: "Definition", text: "Every user/service gets only the minimum permissions required to do their job — nothing more.", color: COLORS.blue },
                  { title: "Why it matters", text: "If NormalUser's credentials are stolen, attacker can't launch EC2 or access restricted data — blast radius is contained.", color: COLORS.accent },
                  { title: "How IAM enforces it", text: "Default DENY → explicit ALLOW only. Any permission not listed = blocked automatically.", color: COLORS.green },
                ].map(c => (
                  <div key={c.title} style={{ background: COLORS.termBg, border: `1px solid ${c.color}33`, borderRadius: 6, padding: "12px 14px" }}>
                    <div style={{ color: c.color, fontSize: 11, fontWeight: 700, marginBottom: 6, textTransform: "uppercase", letterSpacing: 0.5 }}>{c.title}</div>
                    <div style={{ color: COLORS.text, lineHeight: 1.7, fontSize: 11 }}>{c.text}</div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {/* EC2 + Security Group Tab */}
      {activeTab === "ec2" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Panel title="Security Group Rules" icon="🔥">
            <div style={{ fontSize: 11, color: COLORS.muted, marginBottom: 10 }}>
              Inbound rules — acts as a stateful firewall for EC2
            </div>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11 }}>
              <thead>
                <tr style={{ color: COLORS.muted, borderBottom: `1px solid ${COLORS.border}` }}>
                  {["Port", "Protocol", "Source", "Status"].map(h => (
                    <th key={h} style={{ textAlign: "left", padding: "4px 8px", fontWeight: 400 }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {SG_RULES.map((r, i) => (
                  <tr key={i} style={{ borderBottom: `1px solid ${COLORS.border}22` }}>
                    <td style={{ padding: "7px 8px", color: COLORS.accent, fontWeight: 700 }}>{r.port}</td>
                    <td style={{ padding: "7px 8px" }}><Tag color={COLORS.blue}>{r.proto}</Tag></td>
                    <td style={{ padding: "7px 8px", color: COLORS.muted }}>{r.source}<br /><span style={{ fontSize: 10 }}>{r.label}</span></td>
                    <td style={{ padding: "7px 8px" }}><StatusBadge pass={r.allowed} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div style={{ marginTop: 12, background: COLORS.termBg, borderRadius: 5, padding: "10px 12px", fontSize: 11 }}>
              <div style={{ color: COLORS.muted, marginBottom: 4 }}># Port 3306 blocked externally — DB only reachable from VPC</div>
              <code style={{ color: COLORS.green }}>Defense in depth: network layer ✓</code>
            </div>
          </Panel>

          <Panel
            title="EC2 Instance Actions"
            icon="🖥️"
            style={{ borderColor: USERS[activeUser].color + "55" }}
          >
            {/* Session banner */}
            <div style={{
              display: "flex", alignItems: "center", gap: 10, marginBottom: 14,
              background: USERS[activeUser].color + "11",
              border: `1px solid ${USERS[activeUser].color}33`,
              borderRadius: 5, padding: "8px 12px",
            }}>
              <span style={{ fontSize: 16 }}>{USERS[activeUser].icon}</span>
              <div>
                <div style={{ color: USERS[activeUser].color, fontSize: 12, fontWeight: 700 }}>{activeUser}</div>
                <div style={{ color: COLORS.muted, fontSize: 10 }}>{USERS[activeUser].role}</div>
              </div>
              <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 6 }}>
                <div style={{ width: 8, height: 8, borderRadius: "50%", background: ec2State === "running" ? COLORS.green : COLORS.red }} />
                <Tag color={ec2State === "running" ? COLORS.green : COLORS.red}>{ec2State.toUpperCase()}</Tag>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8, marginBottom: 12 }}>
              {EC2_ACTIONS[activeUser].map((a, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1 }}>
                    <ActionButton
                      label={a.label}
                      user={activeUser}
                      onClick={() => {
                        const pass = simulate(a.action, a.expectPass, activeUser);
                        if (pass && a.action === "ec2:RunInstances") setEc2State("running");
                        if (pass && a.action === "ec2:StopInstances") setEc2State("stopped");
                        if (pass && a.action === "ec2:TerminateInstances") setEc2State("stopped");
                      }}
                    />
                  </div>
                  {results[activeUser + a.action] !== undefined && (
                    <StatusBadge pass={results[activeUser + a.action]} />
                  )}
                </div>
              ))}
            </div>

            {/* Contextual hint */}
            <div style={{
              fontSize: 11, background: COLORS.termBg, borderRadius: 4, padding: "8px 10px",
              borderLeft: `3px solid ${activeUser === "AdminUser" ? COLORS.green : COLORS.red}`,
              color: COLORS.muted,
            }}>
              {activeUser === "AdminUser"
                ? <>✓ AdminUser has <code style={{ color: COLORS.green }}>ec2:*</code> — all EC2 operations permitted</>
                : <>✗ NormalUser has no EC2 permissions — IAM blocks at evaluation, request never reaches EC2. <code style={{ color: COLORS.red }}>UnauthorizedOperation</code></>
              }
            </div>
          </Panel>

          <div style={{ gridColumn: "1 / -1" }}>
            <Panel title="Event Log" icon="📋">
              <TermLog logs={logs} />
            </Panel>
          </div>
        </div>
      )}

      {/* S3 Tab */}
      {activeTab === "s3" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Panel title="S3 Bucket Config" icon="🪣">
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 14 }}>
              {[
                { label: "Block all public access", active: !bucketPublic, color: COLORS.green },
                { label: "Server-side encryption (AES-256)", active: true, color: COLORS.green },
                { label: "Versioning enabled", active: true, color: COLORS.green },
                { label: "Bucket policy: deny s3:PutObject (NormalUser)", active: true, color: COLORS.accent },
                { label: "Public access", active: bucketPublic, color: COLORS.red },
              ].map((item, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12 }}>
                  <span style={{ color: item.active ? item.color : COLORS.muted }}>{item.active ? "✓" : "✗"}</span>
                  <span style={{ color: item.active ? COLORS.text : COLORS.muted }}>{item.label}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => {
                setBucketPublic(v => !v);
                log(`Bucket public access ${bucketPublic ? "BLOCKED (secure)" : "ENABLED (⚠️ insecure!)"} `, bucketPublic ? "success" : "error");
              }}
              style={{
                background: bucketPublic ? COLORS.green + "22" : COLORS.red + "22",
                border: `1px solid ${bucketPublic ? COLORS.green : COLORS.red}55`,
                color: bucketPublic ? COLORS.green : COLORS.red,
                padding: "8px 14px",
                borderRadius: 5,
                cursor: "pointer",
                fontSize: 11,
                fontFamily: "monospace",
                width: "100%",
              }}
            >
              {bucketPublic ? "🔓 Click to Block Public Access" : "🔒 Block Public Access: ON — Click to toggle"}
            </button>
          </Panel>

          <Panel
            title="Access Test Scenarios"
            icon="🧪"
            style={{ borderColor: USERS[activeUser].color + "55" }}
          >
            {/* Session banner */}
            <div style={{
              display: "flex", alignItems: "center", gap: 10, marginBottom: 12,
              background: USERS[activeUser].color + "11",
              border: `1px solid ${USERS[activeUser].color}33`,
              borderRadius: 5, padding: "8px 12px",
            }}>
              <span style={{ fontSize: 15 }}>{USERS[activeUser].icon}</span>
              <div>
                <div style={{ color: USERS[activeUser].color, fontSize: 12, fontWeight: 700 }}>{activeUser}</div>
                <div style={{ color: COLORS.muted, fontSize: 10 }}>{USERS[activeUser].role}</div>
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {/* User-specific actions */}
              {S3_ACTIONS[activeUser].map((a, i) => {
                const key = activeUser + a.action;
                return (
                  <div key={i} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <ActionButton
                        label={a.label}
                        user={activeUser}
                        onClick={() => simulate(a.action, a.expectPass, activeUser)}
                      />
                    </div>
                    {results[key] !== undefined && <StatusBadge pass={results[key]} />}
                  </div>
                );
              })}

              {/* Divider */}
              <div style={{ borderTop: `1px dashed ${COLORS.border}`, margin: "4px 0" }} />

              {/* Public access test — always shown */}
              <div style={{ fontSize: 10, color: COLORS.muted, letterSpacing: 0.5, textTransform: "uppercase", marginBottom: 2 }}>
                Anonymous / Public
              </div>
              {(() => {
                const key = "Public" + S3_PUBLIC_ACTION.action;
                return (
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <div style={{ flex: 1 }}>
                      <ActionButton
                        label={S3_PUBLIC_ACTION.label}
                        user={null}
                        onClick={() => {
                          const pass = bucketPublic;
                          setResults(prev => ({ ...prev, [key]: pass }));
                          log(
                            `Public → ${S3_PUBLIC_ACTION.action} — ${pass ? "⚠️ ACCESS GRANTED (bucket is public!)" : "Access Denied [PublicAccessBlock]"}`,
                            pass ? "error" : "success"
                          );
                        }}
                      />
                    </div>
                    {results[key] !== undefined && <StatusBadge pass={results[key]} />}
                  </div>
                );
              })()}
            </div>

            {/* Contextual hint */}
            <div style={{
              marginTop: 12, fontSize: 11, background: COLORS.termBg, borderRadius: 4, padding: "8px 10px",
              borderLeft: `3px solid ${activeUser === "AdminUser" ? COLORS.green : COLORS.red}`,
              color: COLORS.muted,
            }}>
              {activeUser === "AdminUser"
                ? <>✓ AdminUser has <code style={{ color: COLORS.green }}>s3:*</code> — full bucket access including write/delete</>
                : <>✗ NormalUser has only <code style={{ color: COLORS.blue }}>s3:GetObject</code> + <code style={{ color: COLORS.blue }}>s3:ListBucket</code> — write/delete attempts will be denied</>
              }
            </div>
          </Panel>

          <div style={{ gridColumn: "1 / -1" }}>
            <Panel title="Event Log" icon="📋">
              <TermLog logs={logs} />
            </Panel>
          </div>
        </div>
      )}

      {/* MFA Tab */}
      {activeTab === "mfa" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          <Panel title="Multi-Factor Authentication" icon="🛡️">
            <div style={{ fontSize: 12, lineHeight: 1.8, marginBottom: 16 }}>
              {[
                { q: "Why passwords alone are weak:", a: "Phishing, brute force, credential stuffing, reuse across services." },
                { q: "What MFA adds:", a: "Second factor (TOTP/hardware key) — attacker needs both password AND physical device." },
                { q: "AWS MFA types:", a: "Virtual (Google Authenticator), Hardware token (YubiKey), SMS (least secure)." },
                { q: "Best practice:", a: "Enable MFA on root account + all IAM users with console access." },
              ].map((item, i) => (
                <div key={i} style={{ marginBottom: 10 }}>
                  <div style={{ color: COLORS.accent, fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>{item.q}</div>
                  <div style={{ color: COLORS.text, fontSize: 12, paddingLeft: 8, borderLeft: `2px solid ${COLORS.border}` }}>{item.a}</div>
                </div>
              ))}
            </div>
            <button
              onClick={() => {
                setMfaEnabled(v => !v);
                setMfaVerified(false);
                log(`MFA ${mfaEnabled ? "disabled" : "enabled"} for AdminUser`, mfaEnabled ? "error" : "success");
              }}
              style={{
                background: mfaEnabled ? COLORS.green + "22" : COLORS.accent + "22",
                border: `1px solid ${mfaEnabled ? COLORS.green : COLORS.accent}`,
                color: mfaEnabled ? COLORS.green : COLORS.accent,
                padding: "9px 16px",
                borderRadius: 5,
                cursor: "pointer",
                fontSize: 12,
                fontFamily: "monospace",
                width: "100%",
                marginBottom: 8,
              }}
            >
              {mfaEnabled ? "✓ MFA Enabled — Click to Disable" : "Enable MFA for AdminUser"}
            </button>
          </Panel>

          <Panel title="MFA Verification Simulation" icon="🔐">
            <div style={{ fontSize: 12, color: COLORS.muted, marginBottom: 12 }}>
              Simulate MFA challenge when AdminUser tries to access AWS Console
            </div>
            {!mfaEnabled ? (
              <div style={{ background: COLORS.termBg, border: `1px solid ${COLORS.border}`, borderRadius: 5, padding: "14px", textAlign: "center", color: COLORS.muted, fontSize: 12 }}>
                MFA is currently disabled.<br />Enable it in the left panel first.
              </div>
            ) : mfaVerified ? (
              <div style={{ background: COLORS.green + "11", border: `1px solid ${COLORS.green}55`, borderRadius: 6, padding: "20px", textAlign: "center" }}>
                <div style={{ fontSize: 28, marginBottom: 8 }}>✅</div>
                <div style={{ color: COLORS.green, fontWeight: 700, fontSize: 13 }}>MFA Verified</div>
                <div style={{ color: COLORS.muted, fontSize: 11, marginTop: 4 }}>Session elevated — full console access granted</div>
              </div>
            ) : (
              <div>
                <div style={{ background: COLORS.termBg, border: `1px solid ${COLORS.border}`, borderRadius: 6, padding: "16px", marginBottom: 12 }}>
                  <div style={{ color: COLORS.accent, fontSize: 12, marginBottom: 8 }}>🔐 Enter MFA Token (Authenticator App)</div>
                  <div style={{ color: COLORS.muted, fontSize: 11, marginBottom: 12 }}>Use code: <code style={{ color: COLORS.green }}>123456</code> (demo)</div>
                  <input
                    value={mfaInput}
                    onChange={e => setMfaInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    placeholder="000000"
                    style={{
                      width: "100%",
                      background: "#0a1120",
                      border: `1px solid ${mfaError ? COLORS.red : COLORS.border}`,
                      color: COLORS.text,
                      padding: "10px 14px",
                      borderRadius: 4,
                      fontSize: 18,
                      fontFamily: "monospace",
                      textAlign: "center",
                      letterSpacing: 8,
                      marginBottom: 10,
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                  {mfaError && <div style={{ color: COLORS.red, fontSize: 11, marginBottom: 8 }}>✗ Invalid token. Try again.</div>}
                  <button
                    onClick={verifyMFA}
                    style={{
                      width: "100%",
                      background: COLORS.accent + "22",
                      border: `1px solid ${COLORS.accent}`,
                      color: COLORS.accent,
                      padding: "9px",
                      borderRadius: 4,
                      cursor: "pointer",
                      fontFamily: "monospace",
                      fontSize: 12,
                    }}
                  >
                    Verify Token →
                  </button>
                </div>
              </div>
            )}
            <div style={{ marginTop: 14 }}>
              <Panel title="Event Log" icon="📋" style={{ padding: "10px 12px" }}>
                <TermLog logs={logs} />
              </Panel>
            </div>
          </Panel>
        </div>
      )}

      {/* Architecture Tab */}
      {activeTab === "arch" && (
        <Panel title="Security Architecture Overview" icon="🏗️">
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 16 }}>
            <div>
              <div style={{ fontSize: 12, color: COLORS.muted, marginBottom: 10 }}>Defense-in-Depth Layers:</div>
              {[
                { layer: "Layer 1 — IAM", desc: "Identity and access control. Who can do what.", color: COLORS.accent, icon: "🔑" },
                { layer: "Layer 2 — Security Groups", desc: "Network firewall. What traffic reaches the instance.", color: COLORS.blue, icon: "🔥" },
                { layer: "Layer 3 — S3 Bucket Policy", desc: "Data access control. Public block + IAM enforcement.", color: COLORS.green, icon: "🪣" },
                { layer: "Layer 4 — MFA", desc: "Authentication hardening. Second factor required.", color: "#b39ddb", icon: "🛡️" },
              ].map((l, i) => (
                <div key={i} style={{ display: "flex", gap: 10, marginBottom: 10, background: COLORS.termBg, border: `1px solid ${l.color}33`, borderRadius: 5, padding: "10px 12px" }}>
                  <span style={{ fontSize: 16 }}>{l.icon}</span>
                  <div>
                    <div style={{ color: l.color, fontSize: 11, fontWeight: 700, textTransform: "uppercase" }}>{l.layer}</div>
                    <div style={{ color: COLORS.text, fontSize: 12, marginTop: 2 }}>{l.desc}</div>
                  </div>
                </div>
              ))}
            </div>
            <div>
              <div style={{ fontSize: 12, color: COLORS.muted, marginBottom: 10 }}>Viva Key Points:</div>
              {[
                "IAM controls WHO can access AWS resources",
                "Security Groups control WHAT network traffic is allowed",
                "S3 Bucket Policies protect DATA at rest",
                "Together these form Defense in Depth — no single point of failure",
                "Principle of Least Privilege — default DENY, explicit ALLOW",
                "NormalUser credential theft → limited blast radius",
                "MFA adds second factor even if password is compromised",
                "Security Groups are stateful — return traffic automatically allowed",
              ].map((p, i) => (
                <div key={i} style={{ display: "flex", gap: 8, marginBottom: 8, fontSize: 12 }}>
                  <span style={{ color: COLORS.accent }}>→</span>
                  <span style={{ color: COLORS.text, lineHeight: 1.6 }}>{p}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ background: COLORS.termBg, border: `1px solid ${COLORS.border}`, borderRadius: 6, padding: "14px 16px", fontFamily: "monospace", fontSize: 11 }}>
            <div style={{ color: COLORS.muted, marginBottom: 8 }}># Scenario Summary</div>
            <div style={{ color: COLORS.text, lineHeight: 2 }}>
              Internet → <span style={{ color: COLORS.red }}>[SG blocks port 3306]</span> → EC2 (port 22 your IP, port 80 all)<br />
              AdminUser → <span style={{ color: COLORS.green }}>Full EC2 + S3 + IAM access</span><br />
              NormalUser → <span style={{ color: COLORS.blue }}>S3 ReadOnly only</span> | EC2 actions → <span style={{ color: COLORS.red }}>DENIED</span><br />
              Public → S3 bucket → <span style={{ color: COLORS.red }}>DENIED (Block Public Access)</span><br />
              MFA → <span style={{ color: COLORS.accent }}>Required for console sign-in (virtual TOTP)</span>
            </div>
          </div>
        </Panel>
      )}
    </div>
  );
}
