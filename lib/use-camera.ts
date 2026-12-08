"use client";
// =====================================================================
//  useCamera(): a React "hook" that turns the camera on, can switch
//  between the front and back camera, and turns it off when you leave.
// =====================================================================
import { useCallback, useEffect, useRef, useState } from "react";

export type Facing = "user" | "environment";  // "user" = front (selfie) camera, "environment" = back camera
export type CameraStatus = "off" | "starting" | "on" | "blocked" | "unavailable";

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement>(null);   // the <video> element the camera shows in
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>("off");
  const [facing, setFacing] = useState<Facing>("user");
  const [canFlip, setCanFlip] = useState(false);     // true if the device has more than one camera

  const stop = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop()); // switch the camera light off
    streamRef.current = null;
  };

  const start = useCallback(async (want: Facing = "user") => {
    if (!navigator.mediaDevices?.getUserMedia) return setStatus("unavailable");
    setStatus("starting");
    stop();
    try {
      // "await" = wait here until the person says yes/no to the camera popup
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: want }, width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      // Which way does the camera we got actually face? (Laptops often only have a front one.)
      const got = stream.getVideoTracks()[0]?.getSettings().facingMode;
      setFacing(got === "environment" ? "environment" : got === "user" ? "user" : want);
      // Count the cameras (only possible after permission was given).
      const devices = await navigator.mediaDevices.enumerateDevices();
      setCanFlip(devices.filter((d) => d.kind === "videoinput").length > 1);
      setStatus("on");
    } catch (err) {
      setStatus((err as Error).name === "NotAllowedError" ? "blocked" : "unavailable");
    }
  }, []);

  /** Switch between the front and back camera. */
  const flip = useCallback(() => start(facing === "user" ? "environment" : "user"), [facing, start]);

  useEffect(() => stop, []);                         // turn the camera off when the page closes

  return { videoRef, status, facing, canFlip, start, flip, mirrored: facing === "user" };
}
