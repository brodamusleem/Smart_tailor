import { useEffect, useRef, useState } from "react";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Download,
  FileDown,
  FileUp,
  Heart,
  ImagePlus,
  LockKeyhole,
  Plus,
  Search,
  Share2,
  Sparkles,
  Trash2,
  UserRound,
  X,
} from "lucide-react";
import { FilesetResolver, PoseLandmarker } from "@mediapipe/tasks-vision";

type RecordData = {
  id: string;
  name: string;
  phone: string;
  gender: string;
  height: number;
  unit: string;
  measurements: Record<string, string>;
  extra: string;
  notes: string;
  updated: string;
};
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};
const labels = [
  "Neck",
  "Shoulder",
  "Chest",
  "Waist",
  "Hip",
  "Sleeve length",
  "Top length",
  "Trouser length",
  "Thigh",
];
const blank = () => Object.fromEntries(labels.map((x) => [x, ""]));
const readRecords = (): RecordData[] => {
  try {
    return JSON.parse(localStorage.getItem("tailor-camera-records") || "[]");
  } catch {
    return [];
  }
};
const n = (p: any) => (p ? `${p.x},${p.y}` : "");

export default function App() {
  const [records, setRecords] = useState(readRecords),
    [screen, setScreen] = useState<"home" | "form" | "measure" | "edit">(
      "home",
    ),
    [query, setQuery] = useState(""),
    [unit, setUnit] = useState("in"),
    [name, setName] = useState(""),
    [phone, setPhone] = useState(""),
    [gender, setGender] = useState("Woman"),
    [height, setHeight] = useState(""),
    [extra, setExtra] = useState(""),
    [notes, setNotes] = useState(""),
    [measurements, setMeasurements] = useState<Record<string, string>>(blank()),
    [photos, setPhotos] = useState<{ front: string; side: string }>({
      front: "",
      side: "",
    }),
    [step, setStep] = useState<"front" | "side">("front"),
    [notice, setNotice] = useState(""),
    [permission, setPermission] = useState(false),
    [busy, setBusy] = useState(false),
    [editing, setEditing] = useState<string | null>(null),
    [stream, setStream] = useState<MediaStream | null>(null),
    [installPrompt, setInstallPrompt] =
      useState<InstallPromptEvent | null>(null);
  const video = useRef<HTMLVideoElement>(null),
    upload = useRef<HTMLInputElement>(null),
    model = useRef<PoseLandmarker | null>(null);
  useEffect(() => {
    const onInstallPrompt = (event: Event) => {
      event.preventDefault();
      setInstallPrompt(event as InstallPromptEvent);
    };
    const onInstalled = () => setInstallPrompt(null);
    window.addEventListener("beforeinstallprompt", onInstallPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onInstallPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  const installApp = async () => {
    if (!installPrompt) {
      flash("Open your browser menu and choose Install app or Add to Home Screen.");
      return;
    }
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
  };
  const flash = (s: string) => {
    setNotice(s);
    window.setTimeout(() => setNotice(""), 5000);
  };
  const persist = (next: RecordData[]) => {
    setRecords(next);
    localStorage.setItem("tailor-camera-records", JSON.stringify(next));
  };
  const begin = () => {
    setName("");
    setPhone("");
    setGender("Woman");
    setUnit("in");
    setHeight("");
    setExtra("");
    setNotes("");
    setPhotos({ front: "", side: "" });
    setMeasurements(blank());
    setEditing(null);
    setScreen("form");
  };
  const changeUnit = (next: string) => {
    if (next === unit) return;
    const factor = next === "cm" ? 2.54 : 1 / 2.54;
    if (height) setHeight((Number(height) * factor).toFixed(1));
    setMeasurements(
      Object.fromEntries(
        Object.entries(measurements).map(([key, value]) => [
          key,
          value ? (Number(value) * factor).toFixed(1) : "",
        ]),
      ),
    );
    setUnit(next);
  };
  const startMeasures = () => {
    if (!name.trim() || !height || Number(height) <= 0) {
      flash("Please add the customer name and height first.");
      return;
    }
    setPermission(true);
  };
  const capture = async () => {
    if (!window.isSecureContext) {
      flash(
        "Camera needs a secure HTTPS connection. Open this app using HTTPS.",
      );
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      flash(
        "This browser cannot open the camera. Please upload a photo instead.",
      );
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 1920 },
        },
        audio: false,
      });
      setStream(s);
    } catch (e) {
      const err = e as DOMException;
      if (
        err.name === "NotAllowedError" ||
        err.name === "PermissionDeniedError"
      )
        flash(
          "Camera access was blocked. Allow camera access in your browser settings, or upload a photo instead.",
        );
      else if (
        err.name === "NotFoundError" ||
        err.name === "DevicesNotFoundError"
      )
        flash("No camera was found. Please upload a photo instead.");
      else
        flash(
          "Camera could not open. Check browser permissions or upload a photo instead.",
        );
    }
  };
  const stopCamera = () => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
  };
  const takeSnapshot = () => {
    if (!video.current) return;
    const c = document.createElement("canvas");
    c.width = video.current.videoWidth;
    c.height = video.current.videoHeight;
    c.getContext("2d")?.drawImage(video.current, 0, 0);
    setPhotos((p) => ({ ...p, [step]: c.toDataURL("image/jpeg", 0.92) }));
    stopCamera();
    if (step === "front") setStep("side");
  };
  const acceptPhoto = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const src = String(reader.result);
      setPhotos((p) => ({ ...p, [step]: src }));
      if (step === "front") setStep("side");
    };
    reader.readAsDataURL(file);
  };
  const save = () => {
    const rec: RecordData = {
      id: editing || crypto.randomUUID(),
      name,
      phone,
      gender,
      height: Number(height),
      unit,
      measurements,
      extra,
      notes,
      updated: new Date().toISOString(),
    };
    const next = editing
      ? records.map((r) => (r.id === editing ? rec : r))
      : [rec, ...records];
    persist(next);
    setScreen("home");
    setPermission(false);
    flash("Customer saved on this device.");
  };
  const open = (r: RecordData) => {
    setName(r.name);
    setPhone(r.phone);
    setGender(r.gender);
    setHeight(String(r.height));
    setUnit(r.unit);
    setMeasurements(r.measurements);
    setExtra(r.extra);
    setNotes(r.notes);
    setEditing(r.id);
    setScreen("edit");
  };
  const remove = (id: string) => {
    if (confirm("Delete this customer record?"))
      persist(records.filter((r) => r.id !== id));
  };
  const exportBackup = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(records, null, 2)], {
        type: "application/json",
      }),
    );
    a.download = "tailor-camera-backup.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const importBackup = (f?: File) => {
    if (!f) return;
    const rd = new FileReader();
    rd.onload = () => {
      try {
        const data = JSON.parse(String(rd.result));
        if (!Array.isArray(data)) throw Error();
        persist([...data, ...records]);
        flash("Backup imported.");
      } catch {
        flash("That backup file could not be read.");
      }
    };
    rd.readAsText(f);
  };
  async function estimate() {
    if (!photos.front || !photos.side) {
      flash("Take or upload both the front and side photos.");
      return;
    }
    setBusy(true);
    setNotice("Checking photos and finding body landmarks…");
    try {
      if (!model.current) {
        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22/wasm",
        );
        const options = {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
          },
          runningMode: "IMAGE" as const,
          outputSegmentationMasks: true,
          numPoses: 1,
        };
        try {
          model.current = await PoseLandmarker.createFromOptions(vision, {
            ...options,
            baseOptions: { ...options.baseOptions, delegate: "GPU" },
          });
        } catch {
          model.current = await PoseLandmarker.createFromOptions(
            vision,
            options,
          );
        }
      }
      const canvases: HTMLCanvasElement[] = [];
      const results: any[] = [];
      for (const key of ["front", "side"] as const) {
        const img = new Image();
        img.src = photos[key];
        await img.decode();
        const c = document.createElement("canvas");
        c.width = img.naturalWidth;
        c.height = img.naturalHeight;
        const ctx = c.getContext("2d")!;
        ctx.drawImage(img, 0, 0);
        const pixels = ctx.getImageData(0, 0, c.width, c.height).data;
        let lum = 0;
        for (let i = 0; i < pixels.length; i += 64)
          lum +=
            pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114;
        lum /= pixels.length / 64;
        if (lum < 45) {
          throw Error(
            "This photo looks too dark. Move into brighter light and retake it.",
          );
        }
        const res = model.current.detect(c);
        if (!res.landmarks?.length) {
          throw Error(
            `No person found in the ${key} photo. Stand alone, step back, and retake it.`,
          );
        }
        const lm = res.landmarks[0],
          mask = res.segmentationMasks?.[0];
        let top = lm[0].y * c.height,
          bottom = Math.max(lm[27].y, lm[28].y) * c.height;
        if (mask) {
          const d = mask.getAsFloat32Array();
          let first = mask.height,
            last = -1;
          for (let y = 0; y < mask.height; y++) {
            let count = 0;
            for (let x = 0; x < mask.width; x++)
              if (d[y * mask.width + x] > 0.35) count++;
            if (count > mask.width * 0.012) {
              first = Math.min(first, y);
              last = Math.max(last, y);
            }
          }
          if (last > first) {
            top = (first / mask.height) * c.height;
            bottom = (last / mask.height) * c.height;
          }
        }
        if (bottom > c.height * 0.985 || top < 0) {
          throw Error(
            `The ${key} photo cuts off the feet or head. Step back and fit the whole body in the outline.`,
          );
        }
        if (bottom - top < c.height * 0.58)
          throw Error(
            `The person is too small in the ${key} photo. Move closer while keeping the whole body visible.`,
          );
        canvases.push(c);
        results.push({ lm, top, bottom, mask });
      }
      const front = results[0],
        side = results[1];
      const H = Number(height) * (unit === "in" ? 2.54 : 1);
      const scale = H / (front.bottom - front.top);
      const width = (r: any, y: number) => {
        if (!r.mask) return 0;
        const m = r.mask,
          w = m.width,
          h = m.height,
          data = m.getAsFloat32Array();
        const row = Math.max(0, Math.min(h - 1, Math.round(y * h)));
        let lo = w,
          hi = -1;
        for (let x = 0; x < w; x++)
          if (data[row * w + x] > 0.35) {
            lo = Math.min(lo, x);
            hi = Math.max(hi, x);
          }
        return hi > lo
          ? ((hi - lo) / w) * canvases[results.indexOf(r)].width
          : 0;
      };
      const at = (r: any, land: number) => r.lm[land].y * canvases[0].height;
      const points = [
        { key: "Neck", y: front.top + (front.bottom - front.top) * 0.16 },
        { key: "Shoulder", y: at(front, 11) },
        {
          key: "Chest",
          y: at(front, 11) + (at(front, 23) - at(front, 11)) * 0.22,
        },
        {
          key: "Waist",
          y: at(front, 23) + (at(front, 25) - at(front, 23)) * 0.42,
        },
        {
          key: "Hip",
          y:
            (at(front, 23) + at(front, 24)) / 2 +
            (front.bottom - front.top) * 0.12,
        },
        {
          key: "Thigh",
          y: at(front, 23) + (front.bottom - at(front, 23)) * 0.24,
        },
      ];
      const next = { ...blank() };
      for (const p of points) {
        const a = width(front, (p.y - front.top) / (front.bottom - front.top));
        const b = width(side, (p.y - side.top) / (side.bottom - side.top));
        if (a && b) {
          const circ =
            Math.PI *
            (3 * (a * scale + b * scale) -
              Math.sqrt(
                (3 * a * scale + b * scale) * (a * scale + 3 * b * scale),
              ));
          next[p.key] = (circ / (unit === "in" ? 2.54 : 1)).toFixed(1);
        }
      }
      const avg = (a: number, b: number) =>
        ((((a + b) / 2) * scale) / (unit === "in" ? 2.54 : 1)).toFixed(1);
      const shoulderPx = Math.hypot(
        (front.lm[11].x - front.lm[12].x) * canvases[0].width,
        (front.lm[11].y - front.lm[12].y) * canvases[0].height,
      );
      next["Shoulder"] = (
        (shoulderPx * scale) /
        (unit === "in" ? 2.54 : 1)
      ).toFixed(1);
      next["Sleeve length"] = avg(
        Math.hypot(
          (front.lm[11].x - front.lm[15].x) * canvases[0].width,
          (front.lm[11].y - front.lm[15].y) * canvases[0].height,
        ),
        Math.hypot(
          (front.lm[12].x - front.lm[16].x) * canvases[0].width,
          (front.lm[12].y - front.lm[16].y) * canvases[0].height,
        ),
      );
      next["Top length"] = (
        ((at(front, 23) - front.top) * scale) /
        (unit === "in" ? 2.54 : 1)
      ).toFixed(1);
      next["Trouser length"] = (
        ((front.bottom - at(front, 23)) * scale) /
        (unit === "in" ? 2.54 : 1)
      ).toFixed(1);
      setMeasurements(next);
      setPhotos({ front: "", side: "" });
      setScreen("edit");
      setPermission(false);
      flash(
        "Estimates ready. Please check each one with a tape. Photos were used on this phone and discarded.",
      );
    } catch (e) {
      flash(
        e instanceof Error
          ? e.message
          : "Could not check these photos. Try again in brighter light.",
      );
    } finally {
      setBusy(false);
    }
  }
  const silhouette = (
    <svg className="guide" viewBox="0 0 180 390" aria-hidden="true">
      <path
        d="M90 29c-17 0-25 12-25 29s8 30 25 30 25-13 25-30S107 29 90 29ZM65 98 43 109 33 185l19 4 11-52 4 82-7 127h22l8-97 8 97h22l-7-127 4-82 11 52 19-4-10-76-22-11-25-8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M22 372h136"
        stroke="currentColor"
        strokeWidth="2"
        strokeDasharray="5 6"
      />
    </svg>
  );
  return (
    <main className="app">
      <header className="topbar">
        <button className="brand" onClick={() => setScreen("home")}>
          <span className="brandmark">
            <Sparkles size={19} />
          </span>
          <span>
            Tailor <b>Camera</b>
          </span>
        </button>
        <div className="topactions">
          <button className="installButton" onClick={installApp}>
            <Download size={15} /> Install app
          </button>
          <span className="private">
            <LockKeyhole size={13} /> Private on this phone
          </span>
        </div>
      </header>
      {screen === "home" ? (
        <>
          <section className="welcome">
            <div className="eyebrow">YOUR MEASUREMENT STUDIO</div>
            <h1>
              Better fit starts
              <br />
              with <span>two views.</span>
            </h1>
            <p>Keep every customer’s measurements in one simple place.</p>
            <button className="primary big" onClick={begin}>
              <Plus size={20} /> Add a customer
            </button>
            <div className="privacy">
              <LockKeyhole size={15} /> Photos are processed here and never
              saved.
            </div>
          </section>
          <section className="records">
            <div className="sectionhead">
              <div>
                <h2>Your customers</h2>
                <small>
                  {records.length} saved{" "}
                  {records.length === 1 ? "record" : "records"}
                </small>
              </div>
              <div className="backup">
                <button
                  className="iconbtn"
                  onClick={exportBackup}
                  title="Export backup"
                >
                  <FileDown size={18} />
                </button>
                <label className="iconbtn" title="Import backup">
                  <FileUp size={18} />
                  <input
                    hidden
                    type="file"
                    accept="application/json"
                    onChange={(e) => importBackup(e.target.files?.[0])}
                  />
                </label>
              </div>
            </div>
            <label className="search">
              <Search size={18} />
              <input
                placeholder="Search name or phone number"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {records.filter((r) =>
              `${r.name} ${r.phone}`
                .toLowerCase()
                .includes(query.toLowerCase()),
            ).length === 0 ? (
              <div className="empty">
                <div className="emptyicon">
                  <UserRound size={24} />
                </div>
                <strong>
                  {records.length
                    ? "No matches found"
                    : "Your first customer is one tap away."}
                </strong>
                <span>
                  {records.length
                    ? "Try another name or phone number."
                    : "Add a customer to start building your list."}
                </span>
                {!records.length && (
                  <button className="textbtn" onClick={begin}>
                    Add customer <ChevronRight size={16} />
                  </button>
                )}
              </div>
            ) : (
              records
                .filter((r) =>
                  `${r.name} ${r.phone}`
                    .toLowerCase()
                    .includes(query.toLowerCase()),
                )
                .map((r) => (
                  <article className="record" key={r.id}>
                    <button className="recordmain" onClick={() => open(r)}>
                      <span className="avatar">
                        {r.name.slice(0, 1).toUpperCase()}
                      </span>
                      <span className="recordcopy">
                        <b>{r.name}</b>
                        <small>
                          {r.phone || "No phone number"} · {r.gender}
                        </small>
                      </span>
                      <ChevronRight size={19} />
                    </button>
                    <button
                      className="share"
                      onClick={() => {
                        if (!r.phone) {
                          flash(
                            "Add a phone number to share this record on WhatsApp.",
                          );
                          return;
                        }
                        const text = `Measurements for ${r.name}\n${Object.entries(
                          r.measurements,
                        )
                          .filter(([, v]) => v)
                          .map(([k, v]) => `${k}: ${v} ${r.unit}`)
                          .join("\n")}`;
                        window.open(
                          `https://wa.me/${r.phone.replace(/\D/g, "")}?text=${encodeURIComponent(text)}`,
                          "_blank",
                        );
                      }}
                    >
                      <Share2 size={16} /> Share
                    </button>
                    <button
                      className="delete"
                      onClick={() => remove(r.id)}
                      aria-label={`Delete ${r.name}`}
                    >
                      <Trash2 size={16} />
                    </button>
                  </article>
                ))
            )}
          </section>
        </>
      ) : null}
      {(screen === "form" || screen === "measure" || screen === "edit") && (
        <section className="workspace">
          <button
            className="back"
            onClick={() => {
              setPermission(false);
              setScreen("home");
            }}
          >
            <ChevronLeft size={18} /> Back to customers
          </button>
          <div className="worktitle">
            <div className="eyebrow">
              {editing ? "CUSTOMER RECORD" : "NEW CUSTOMER"}
            </div>
            <h1>
              {screen === "measure"
                ? "Let’s get the fit."
                : screen === "edit"
                  ? "Measurements for"
                  : "Who are we measuring?"}
            </h1>
            <p>
              {screen === "measure"
                ? "Two quick photos help estimate a starting fit."
                : "A few details first. You can add measurements next."}
            </p>
          </div>
          {screen === "form" ? (
            <div className="formcard">
              <label className="field">
                Customer name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Amara Okafor"
                  autoComplete="name"
                />
              </label>
              <label className="field">
                Phone number <small>Optional</small>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 080 1234 5678"
                  type="tel"
                />
              </label>
              <div className="field">
                <span>Gender</span>
                <div className="choices">
                  {["Woman", "Man", "Other"].map((g) => (
                    <button
                      key={g}
                      className={gender === g ? "choice active" : "choice"}
                      onClick={() => setGender(g)}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <div className="field">
                <span>Height</span>
                <div className="heightrow">
                  <input
                    value={height}
                    onChange={(e) => setHeight(e.target.value)}
                    placeholder={unit === "in" ? "e.g. 66" : "e.g. 168"}
                    type="number"
                    inputMode="decimal"
                  />
                  <div className="toggle">
                    {["in", "cm"].map((u) => (
                      <button
                        key={u}
                        className={unit === u ? "selected" : ""}
                        onClick={() => changeUnit(u)}
                      >
                        {u}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="tip">
                <Sparkles size={16} />
                <span>
                  Height helps us turn the photo into a useful starting
                  estimate.
                </span>
              </div>
              <button className="primary wide" onClick={startMeasures}>
                Continue to photos <ChevronRight size={18} />
              </button>
            </div>
          ) : (
            <>
              <div className="privacybanner">
                <LockKeyhole size={16} />
                <span>
                  <b>Your photos stay private.</b> They are processed on this
                  phone and never saved or uploaded.
                </span>
              </div>
              {screen === "measure" ? (
                <div className="photoFlow">
                  <div className="stepper">
                    <span className={step === "front" ? "current done" : ""}>
                      1 <small>Front view</small>
                    </span>
                    <i />
                    <span className={step === "side" ? "current" : ""}>
                      2 <small>Side view</small>
                    </span>
                  </div>
                  <div className="capturecard">
                    <div className="capturetop">
                      <div>
                        <span className="eyebrow">
                          {step === "front" ? "PHOTO 1 OF 2" : "PHOTO 2 OF 2"}
                        </span>
                        <h2>{step === "front" ? "Front view" : "Side view"}</h2>
                      </div>
                      <span className="tag">
                        <CircleCheck size={14} /> Whole body
                      </span>
                    </div>
                    <div className="stage">
                      {photos[step] ? (
                        <img src={photos[step]} alt={`${step} photo preview`} />
                      ) : (
                        <>
                          {silhouette}
                          <div className="posecopy">
                            <b>
                              {step === "front"
                                ? "Face the camera"
                                : "Turn to the side"}
                            </b>
                            <span>
                              {step === "front"
                                ? "Feet apart, arms slightly away."
                                : "Stand naturally with arms relaxed."}
                            </span>
                          </div>
                        </>
                      )}
                      <div className="stagehint">HEAD TO FEET IN FRAME</div>
                    </div>
                    <div className="captureactions">
                      <button
                        className="primary"
                        disabled={busy}
                        onClick={capture}
                      >
                        <Camera size={18} />
                        {photos[step] ? "Retake photo" : "Take photo"}
                      </button>
                      <button
                        className="secondary"
                        onClick={() => upload.current?.click()}
                      >
                        <ImagePlus size={18} /> Upload
                      </button>
                    </div>
                    <button
                      className="guidelink"
                      onClick={() =>
                        flash(
                          step === "front"
                            ? "Stand 2–3 metres away. Keep your head and both feet inside the outline."
                            : "Turn sideways. Keep your arms loose and both feet in frame.",
                        )
                      }
                    >
                      Tips for a good photo <ChevronRight size={15} />
                    </button>
                    {step === "side" && (
                      <button
                        className="smallback"
                        onClick={() => setStep("front")}
                      >
                        <ChevronLeft size={15} /> Retake front view
                      </button>
                    )}
                  </div>
                  <div className="photoFooter">
                    <span>
                      <LockKeyhole size={13} /> Photos are discarded after
                      measuring.
                    </span>
                    <button
                      className="primary"
                      onClick={estimate}
                      disabled={busy || !photos.front || !photos.side}
                    >
                      {busy ? (
                        "Checking photos…"
                      ) : (
                        <>
                          Estimate measurements <ChevronRight size={17} />
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="measureEdit">
                  {editing && (
                    <div className="recordDetails">
                      <label className="field">
                        Customer name
                        <input
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                        />
                      </label>
                      <label className="field">
                        Phone number
                        <input
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          type="tel"
                        />
                      </label>
                      <div className="field">
                        <span>Gender</span>
                        <div className="choices">
                          {["Woman", "Man", "Other"].map((g) => (
                            <button
                              key={g}
                              className={
                                gender === g ? "choice active" : "choice"
                              }
                              onClick={() => setGender(g)}
                            >
                              {g}
                            </button>
                          ))}
                        </div>
                      </div>
                      <label className="field">
                        Height
                        <div className="heightrow">
                          <input
                            value={height}
                            onChange={(e) => setHeight(e.target.value)}
                            type="number"
                          />
                          <div className="toggle">
                            {["in", "cm"].map((u) => (
                              <button
                                key={u}
                                className={unit === u ? "selected" : ""}
                                onClick={() => changeUnit(u)}
                              >
                                {u}
                              </button>
                            ))}
                          </div>
                        </div>
                      </label>
                    </div>
                  )}
                  <div className="estimateTag">
                    <Sparkles size={15} /> PHOTO ESTIMATES{" "}
                    <span>Check with a tape</span>
                  </div>
                  <div className="measurementGrid">
                    {labels.map((l) => (
                      <label key={l} className="measureField">
                        <span>{l}</span>
                        <div>
                          <input
                            value={measurements[l] || ""}
                            onChange={(e) =>
                              setMeasurements({
                                ...measurements,
                                [l]: e.target.value,
                              })
                            }
                            inputMode="decimal"
                            placeholder="—"
                          />
                          <small>{unit}</small>
                        </div>
                      </label>
                    ))}
                  </div>
                  <p className="measureNote">
                    These are starting estimates from the photo. Please confirm
                    each measurement with a tape before cutting fabric.
                  </p>
                  <label className="field extraField">
                    Other measurements <small>Optional</small>
                    <input
                      value={extra}
                      onChange={(e) => setExtra(e.target.value)}
                      placeholder="e.g. wrist 7 in, cuff 9 in"
                    />
                  </label>
                  <label className="field extraField">
                    Style & fabric notes <small>Optional</small>
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. relaxed fit, Ankara cotton"
                      rows={3}
                    />
                  </label>
                  <div className="editactions">
                    <button
                      className="secondary"
                      onClick={() => {
                        setScreen("measure");
                        setStep("front");
                      }}
                    >
                      <Camera size={17} /> Retake photos
                    </button>
                    <button className="primary" onClick={save}>
                      Save customer <ChevronRight size={17} />
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </section>
      )}
      <footer>
        <span>
          MADE FOR YOUR WORKSHOP <Heart size={12} fill="currentColor" />
        </span>
        <span>Simple tools. Better fits.</span>
      </footer>
      {notice && (
        <div className="toast">
          <CircleCheck size={17} />
          {notice}
          <button onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </div>
      )}
      {permission && (
        <div className="overlay" onClick={() => setPermission(false)}>
          <section className="dialog" onClick={(e) => e.stopPropagation()}>
            <button className="close" onClick={() => setPermission(false)}>
              <X size={19} />
            </button>
            <div className="dialogicon">
              <Camera size={24} />
            </div>
            <div className="eyebrow">A QUICK PRIVACY CHECK</div>
            <h2>Ask your customer first.</h2>
            <p>
              Tell them you’ll take two photos to help estimate their
              measurements. Their photos stay on this phone and are deleted
              after measuring.
            </p>
            <div className="consent">
              <LockKeyhole size={16} /> Photos are never saved or uploaded.
            </div>
            <button
              className="primary wide"
              onClick={() => {
                setPermission(false);
                setScreen("measure");
              }}
            >
              They agree — continue <ChevronRight size={18} />
            </button>
            <button
              className="secondary wide"
              onClick={() => setPermission(false)}
            >
              Go back
            </button>
          </section>
        </div>
      )}
      {stream && (
        <div className="overlay">
          <section className="cameraDialog">
            <video
              ref={(el) => {
                if (el) el.srcObject = stream;
              }}
              autoPlay
              playsInline
            />
            <div className="cameraControls">
              <button className="secondary" onClick={stopCamera}>
                Cancel
              </button>
              <button className="primary" onClick={takeSnapshot}>
                <Camera size={18} /> Take photo
              </button>
            </div>
          </section>
        </div>
      )}
      <input
        ref={upload}
        hidden
        type="file"
        accept="image/*"
        onChange={(e) => acceptPhoto(e.target.files?.[0])}
      />
    </main>
  );
}
