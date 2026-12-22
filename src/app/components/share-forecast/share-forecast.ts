import {
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import {
  LucideCheck,
  LucideCopy,
  LucideMail,
  LucideMessageCircle,
  LucideSend,
} from '@lucide/angular';
import { ForecastDay } from '../../models/weather.models';
import { Location } from '../../services/location';
import { SoundService } from '../../services/sound';
import { Weather } from '../../services/weather';
import {
  formatForecastDate,
  formatNumber,
  formatTemperature,
  formatWindSpeed,
  getWeatherCondition,
} from '../../utils/weather.utils';

export type ShareMode = 'forecast' | 'app';

interface BurstRay {
  angle: number;
  dist: number;
  len: number;
  color: string;
}

interface SendPose {
  rootTransform: string;
  pillX: number;
  pillWidth: number;
  sendOpacity: number;
  sendY: number;
  sentOpacity: number;
  sentY: number;
  checkDashOffset: number;
  trailOpacity: number;
  trailOffset: number;
  planeTransform: string;
  planeOpacity: number;
  burstOpacity: number;
  burstRays: BurstRay[];
}

const CHECK_LEN = 24;
const clamp = (x: number, lo = 0, hi = 1): number => Math.max(lo, Math.min(hi, x));
const ease = (v: number): number => 1 - Math.pow(1 - clamp(v), 3);

function glide(x: number): number {
  const v = clamp(x);
  return v * v * v * (10 + v * (-15 + v * 6));
}

function bump(age: number, span = 0.34): number {
  return Math.pow(Math.sin(Math.PI * clamp(age / span)), 2);
}

function computeSendPose(sent: boolean, age: number, press: number): SendPose {
  const a = sent ? ease((age - 0.12) / 0.23) : 0;
  const v = sent ? glide(age / 0.54) : 0;
  const fly = sent ? ease((age - 0.024) / 0.5) : 0;
  const w = 196 - 20 * bump(sent ? age : 10, 0.44);
  const planeX = 82 + 162 * fly;
  const planeY = 71 - 49 * Math.sin(fly * 2.17);
  const planeScale = 0.92 + 0.18 * Math.sin(v * Math.PI);
  const planeRot = (0.67 * fly * 180) / Math.PI;
  const burstT = sent ? (age - 0.34) / 0.33 : -1;
  const showBurst = burstT >= 0 && burstT < 1;
  const burstOpacity = showBurst ? Math.sin(Math.pow(burstT, 0.68) * Math.PI) : 0;
  const burstRays: BurstRay[] = [];
  if (showBurst) {
    const baseDist = 20 * (0.45 + 0.9 * (1 - Math.pow(1 - burstT, 3)));
    const len = 3 + 6 * Math.sin(Math.PI * burstT);
    for (let i = 0; i < 8; i++) {
      burstRays.push({
        angle: (i * 45) + 7.5,
        dist: +baseDist.toFixed(2),
        len: +len.toFixed(2),
        color: i % 3 === 1 ? '#f8b02d' : '#087c67',
      });
    }
  }

  return {
    rootTransform: `translate(136 71) scale(${+(1 - press * 0.042).toFixed(4)})`,
    pillX: +(-w / 2).toFixed(2),
    pillWidth: +w.toFixed(2),
    sendOpacity: +(1 - glide(a / 0.55)).toFixed(3),
    sendY: +(-15 * a).toFixed(2),
    sentOpacity: +(a * glide((a - 0.34) / 0.66)).toFixed(3),
    sentY: +(12 * (1 - a)).toFixed(2),
    checkDashOffset: +(CHECK_LEN * (1 - (sent ? clamp((age - 0.19) / 0.17) : 0))).toFixed(2),
    trailOpacity: sent && age < 0.57 ? +bump(age, 0.57).toFixed(3) : 0,
    trailOffset: +(-age * 45).toFixed(2),
    planeTransform: `translate(${+planeX.toFixed(2)} ${+planeY.toFixed(2)}) rotate(${+planeRot.toFixed(2)}) scale(${+planeScale.toFixed(3)})`,
    planeOpacity: sent ? +(1 - glide((age - 0.3) / 0.21)).toFixed(3) : 1,
    burstOpacity: +burstOpacity.toFixed(3),
    burstRays,
  };
}

let shareSeq = 0;

@Component({
  selector: 'app-share-forecast',
  imports: [LucideCheck, LucideCopy, LucideMail, LucideMessageCircle, LucideSend],
  templateUrl: './share-forecast.html',
  styleUrl: './share-forecast.scss',
})
export class ShareForecast {
  private readonly weather = inject(Weather);
  private readonly locations = inject(Location);
  private readonly sound = inject(SoundService);
  private readonly destroyRef = inject(DestroyRef);

  readonly day = input<ForecastDay | null>(null);
  readonly uid = `wn-send-${++shareSeq}`;

  readonly mode = signal<ShareMode>('forecast');
  readonly sent = signal(false);
  readonly copied = signal(false);
  readonly feedback = signal('');
  readonly pose = signal<SendPose>(computeSendPose(false, 10, 0));

  readonly appUrl = computed(() =>
    typeof window !== 'undefined' ? window.location.origin : 'https://weather-now.app',
  );

  readonly shareTitle = computed(() =>
    this.mode() === 'app'
      ? 'Weather Now — Live Forecast'
      : `${this.locations.locationLabel()} Weather`,
  );

  readonly shareMessage = computed(() => {
    const url = this.appUrl();
    if (this.mode() === 'app') {
      return `Check out Weather Now — live forecasts, air quality, and 16-day outlook: ${url}`;
    }

    const city = this.locations.locationLabel();
    const unit = this.weather.temperatureUnit();
    const windUnit = this.weather.windUnit();
    const targetDay = this.day();

    if (targetDay) {
      const dateLabel = formatForecastDate(targetDay.time, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      });
      const cond = getWeatherCondition(targetDay.weather_code, true).label;
      const high = formatTemperature(targetDay.temperature_2m_max, unit, 0);
      const low = formatTemperature(targetDay.temperature_2m_min, unit, 0);
      const parts = [`${city} (${dateLabel}): ${cond}, High ${high} / Low ${low}`];
      if (targetDay.precipitation_probability_max != null) {
        parts.push(`Rain ${formatNumber(targetDay.precipitation_probability_max)}%`);
      }
      if (targetDay.wind_speed_10m_max != null) {
        parts.push(`Wind ${formatWindSpeed(targetDay.wind_speed_10m_max, windUnit, 0)}`);
      }
      return `${parts.join(' • ')}\n${url}`;
    }

    const current = this.weather.currentWeather();
    if (!current) {
      return `Check live weather for ${city} on Weather Now: ${url}`;
    }

    const temp = formatTemperature(current.temperature_2m, unit, 0);
    const cond = getWeatherCondition(current.weather_code, current.is_day).label;
    const parts = [`${city}: ${temp}, ${cond}`];
    if (current.relative_humidity_2m != null) {
      parts.push(`Humidity ${formatNumber(current.relative_humidity_2m)}%`);
    }
    if (current.wind_speed_10m != null) {
      parts.push(`Wind ${formatWindSpeed(current.wind_speed_10m, windUnit, 0)}`);
    }
    const today = this.weather.dailyForecast()[0];
    if (today?.temperature_2m_max != null && today?.temperature_2m_min != null) {
      parts.push(
        `H ${formatTemperature(today.temperature_2m_max, unit, 0)} / L ${formatTemperature(today.temperature_2m_min, unit, 0)}`,
      );
    }
    return `${parts.join(' • ')}\n${url}`;
  });

  readonly whatsappHref = computed(
    () => `https://wa.me/?text=${encodeURIComponent(this.shareMessage())}`,
  );

  readonly mailHref = computed(
    () =>
      `mailto:?subject=${encodeURIComponent(this.shareTitle())}&body=${encodeURIComponent(this.shareMessage())}`,
  );

  private animFrame = 0;
  private startTime = -60;
  private pressedTime = -60;
  private releasedTime = -60;
  private releasePressure = 0;
  private isPressing = false;
  private resetTimer: ReturnType<typeof setTimeout> | null = null;
  private copyTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.destroyRef.onDestroy(() => {
      if (this.animFrame) cancelAnimationFrame(this.animFrame);
      if (this.resetTimer) clearTimeout(this.resetTimer);
      if (this.copyTimer) clearTimeout(this.copyTimer);
    });
  }

  setMode(mode: ShareMode): void {
    if (this.mode() === mode) return;
    this.mode.set(mode);
    this.resetSendState();
  }

  onPointerDown(event: PointerEvent): void {
    if (event.button !== 0 || !event.isPrimary || this.shouldReduceMotion()) return;
    this.isPressing = true;
    this.pressedTime = this.nowSec();
    this.scheduleFrame();
  }

  onPointerUp(): void {
    if (!this.isPressing) return;
    const t = this.nowSec();
    this.isPressing = false;
    this.releasePressure = clamp((t - this.pressedTime) / 0.06, 0.7, 1);
    this.releasedTime = t;
    this.scheduleFrame();
  }

  async send(): Promise<void> {
    if (this.sent()) {
      this.resetSendState();
      return;
    }

    const text = this.shareMessage();
    const title = this.shareTitle();
    let outcome = 'Ready to share';

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title, text, url: this.appUrl() });
        outcome = 'Shared with someone!';
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') {
          this.feedback.set('Share cancelled.');
          return;
        }
        const ok = await this.copyText(text);
        outcome = ok ? 'Copied message to share!' : 'Select copy or a channel below.';
      }
    } else {
      const ok = await this.copyText(text);
      outcome = ok ? 'Copied forecast link to share!' : 'Use WhatsApp or Email below.';
    }

    this.triggerSent(outcome);
  }

  async copyOnly(): Promise<void> {
    const ok = await this.copyText(this.shareMessage());
    if (ok) {
      this.copied.set(true);
      this.feedback.set('Copied to clipboard!');
      if (this.copyTimer) clearTimeout(this.copyTimer);
      this.copyTimer = setTimeout(() => this.copied.set(false), 1800);
    } else {
      this.feedback.set('Clipboard unavailable on this browser.');
    }
  }

  private triggerSent(message: string): void {
    this.sound.click('send');
    this.sent.set(true);
    this.feedback.set(message);
    if (this.shouldReduceMotion()) {
      this.pose.set(computeSendPose(true, 10, 0));
    } else {
      this.startTime = this.nowSec();
      this.scheduleFrame();
    }
    if (this.resetTimer) clearTimeout(this.resetTimer);
    this.resetTimer = setTimeout(() => this.resetSendState(), 3600);
  }

  private resetSendState(): void {
    if (this.resetTimer) {
      clearTimeout(this.resetTimer);
      this.resetTimer = null;
    }
    this.sent.set(false);
    this.feedback.set('');
    this.pose.set(computeSendPose(false, 10, 0));
  }

  private async copyText(text: string): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) return false;
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }

  private scheduleFrame(): void {
    if (this.animFrame) return;
    this.animFrame = requestAnimationFrame(() => this.tick());
  }

  private tick(): void {
    this.animFrame = 0;
    const t = this.nowSec();
    const age = this.sent() ? Math.max(0, t - this.startTime) : 10;
    const press = this.isPressing
      ? ease((t - this.pressedTime) / 0.08)
      : this.releasePressure * (1 - ease((t - this.releasedTime) / 0.16));

    this.pose.set(computeSendPose(this.sent(), age, press));

    const moving = (this.sent() && age < 0.78) || this.isPressing || t - this.releasedTime < 0.22;
    if (moving) {
      this.scheduleFrame();
    } else if (this.sent()) {
      this.pose.set(computeSendPose(true, 10, 0));
    } else {
      this.pose.set(computeSendPose(false, 10, 0));
    }
  }

  private shouldReduceMotion(): boolean {
    return (
      !this.weather.animations() ||
      this.weather.reducedMotion() ||
      (typeof window !== 'undefined' &&
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    );
  }

  private nowSec(): number {
    return typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000;
  }
}
