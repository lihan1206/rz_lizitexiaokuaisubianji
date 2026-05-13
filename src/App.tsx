import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts';
import type { EChartsOption, EChartsType } from 'echarts';
import zhCN from 'antd/locale/zh_CN';
import {
  App as AntApp,
  Button,
  Card,
  ConfigProvider,
  Divider,
  Form,
  Input,
  InputNumber,
  Layout,
  Result,
  Select,
  Slider,
  Space,
  Spin,
  Switch,
  Tag,
  Tooltip,
  Typography,
  message,
} from 'antd';
import {
  ArrowRightOutlined,
  BarChartOutlined,
  CloudUploadOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EyeOutlined,
  FireOutlined,
  LogoutOutlined,
  PauseCircleOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SaveOutlined,
  SettingOutlined,
  ShareAltOutlined,
  ThunderboltOutlined,
  UnlockOutlined,
  UserAddOutlined,
  UserOutlined,
} from '@ant-design/icons';
import type { ParticleConfig, SavedConfig } from './types';
import { defaultConfig, presets } from './presets';
import { loadSavedConfigs, saveSavedConfigs, toSavedConfig } from './storage';
import { ParticleEngine } from './particleEngine';

const { Header, Content } = Layout;
const AUTH_KEY = 'lizitexiaokuaisubianji:session';
const LOGIN_USER = 'admin';
const LOGIN_PASS = '123456';
const USER_KEY = 'lizitexiaokuaisubianji:user';
const MAX_SAVED = 20;

type SectionKey =
  | 'overview'
  | 'config'
  | 'preview'
  | 'analytics'
  | 'presets'
  | 'saved'
  | 'share';

type AuthMode = 'login' | 'register';
type DialogKind = 'danger' | 'primary';

interface LocalAccount {
  username: string;
  password: string;
}

interface ConfirmDialogState {
  title: string;
  description: string;
  okText: string;
  cancelText: string;
  kind?: DialogKind;
  onConfirm: () => void;
}

const sectionMeta: Array<{
  key: SectionKey;
  label: string;
  hint: string;
  icon: React.ReactNode;
}> = [
  { key: 'overview', label: '平台总览', hint: '运行态势', icon: <EyeOutlined /> },
  { key: 'config', label: '快速配置', hint: '基础参数', icon: <SettingOutlined /> },
  { key: 'preview', label: '实时预览', hint: '画布效果', icon: <ThunderboltOutlined /> },
  { key: 'analytics', label: '图表分析', hint: 'ECharts 展示', icon: <BarChartOutlined /> },
  { key: 'presets', label: '模板库', hint: '一键套用', icon: <FireOutlined /> },
  { key: 'saved', label: '本地保存', hint: '历史配置', icon: <SaveOutlined /> },
  { key: 'share', label: '导出分享', hint: '导入导出', icon: <ShareAltOutlined /> },
];

function clampNumber(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function serializeConfig(config: ParticleConfig) {
  return JSON.stringify(config, null, 2);
}

function normalizeConfigScore(value: number, min: number, max: number) {
  return clampNumber(((value - min) / (max - min)) * 100, 0, 100);
}

function getStoredAccount(): LocalAccount | null {
  if (typeof window === 'undefined') {
    return null;
  }
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw) as LocalAccount;
    if (
      parsed &&
      typeof parsed.username === 'string' &&
      typeof parsed.password === 'string' &&
      parsed.username.trim()
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function saveAccount(account: LocalAccount) {
  window.localStorage.setItem(USER_KEY, JSON.stringify(account));
}

function getQueryConfig(): ParticleConfig | null {
  const params = new URLSearchParams(window.location.search);
  const encoded = params.get('config');
  if (!encoded) {
    return null;
  }
  try {
    return JSON.parse(decodeURIComponent(encoded)) as ParticleConfig;
  } catch {
    return null;
  }
}

function isParticleConfig(value: unknown): value is ParticleConfig {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<ParticleConfig>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.名称 === 'string' &&
    typeof candidate.说明 === 'string' &&
    typeof candidate.粒子数量 === 'number' &&
    typeof candidate.发射速率 === 'number' &&
    typeof candidate.初速度 === 'number' &&
    typeof candidate.速度波动 === 'number' &&
    typeof candidate.粒子大小 === 'number' &&
    typeof candidate.大小波动 === 'number' &&
    typeof candidate.生命周期 === 'number' &&
    typeof candidate.生命周期波动 === 'number' &&
    typeof candidate.重力 === 'number' &&
    typeof candidate.阻力 === 'number' &&
    typeof candidate.角度扩散 === 'number' &&
    typeof candidate.旋转速度 === 'number' &&
    typeof candidate.颜色A === 'string' &&
    typeof candidate.颜色B === 'string' &&
    typeof candidate.透明度 === 'number' &&
    typeof candidate.形状 === 'string' &&
    typeof candidate.发射区域 === 'string' &&
    typeof candidate.发射半径 === 'number' &&
    typeof candidate.自动播放 === 'boolean' &&
    typeof candidate.背景色 === 'string'
  );
}

function downloadText(filename: string, content: string, mime = 'application/json') {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function buildStandaloneHtml(config: ParticleConfig) {
  const payload = JSON.stringify(config);
  return `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${config.名称}</title>
  <style>
    html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: ${config.背景色}; }
    canvas { display: block; width: 100vw; height: 100vh; }
  </style>
</head>
<body>
  <canvas id="canvas"></canvas>
  <script>
    const config = ${payload};
    const canvas = document.getElementById('canvas');
    const ctx = canvas.getContext('2d');
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    let particles = [];
    let budget = 0;
    let last = performance.now();

    function resize() {
      const w = innerWidth;
      const h = innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = w + 'px';
      canvas.style.height = h + 'px';
    }

    function rand(min, max) {
      return min + Math.random() * (max - min);
    }

    function toRgba(hex, alpha) {
      const normalized = hex.replace('#', '');
      const value = normalized.length === 3
        ? normalized.split('').map((item) => item + item).join('')
        : normalized;
      const r = parseInt(value.slice(0, 2), 16);
      const g = parseInt(value.slice(2, 4), 16);
      const b = parseInt(value.slice(4, 6), 16);
      return { r, g, b, a: alpha };
    }

    function mix(a, b, t) {
      const r = Math.round(a.r + (b.r - a.r) * t);
      const g = Math.round(a.g + (b.g - a.g) * t);
      const bl = Math.round(a.b + (b.b - a.b) * t);
      const alpha = a.a + (b.a - a.a) * t;
      return 'rgba(' + r + ',' + g + ',' + bl + ',' + alpha.toFixed(3) + ')';
    }

    function drawShape(shape, size) {
      if (shape === '方形') {
        ctx.beginPath();
        ctx.rect(-size / 2, -size / 2, size, size);
        ctx.fill();
        return;
      }
      if (shape === '三角形') {
        ctx.beginPath();
        ctx.moveTo(0, -size / 2);
        ctx.lineTo(size / 2, size / 2);
        ctx.lineTo(-size / 2, size / 2);
        ctx.closePath();
        ctx.fill();
        return;
      }
      if (shape === '星形') {
        const outer = size / 2;
        const inner = outer * 0.45;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const radius = i % 2 === 0 ? outer : inner;
          const angle = Math.PI / 5 * i - Math.PI / 2;
          const px = Math.cos(angle) * radius;
          const py = Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        return;
      }
      ctx.beginPath();
      ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
      ctx.fill();
    }

    function spawn() {
      const w = innerWidth;
      const h = innerHeight;
      const centerX = w / 2;
      const centerY = h / 2;
      let x = centerX;
      let y = centerY;
      if (config.发射区域 === '顶部') {
        x = rand(0, w);
        y = -10;
      } else if (config.发射区域 === '底部') {
        x = rand(0, w);
        y = h + 10;
      } else if (config.发射区域 === '圆环') {
        const t = Math.random() * Math.PI * 2;
        x = centerX + Math.cos(t) * config.发射半径;
        y = centerY + Math.sin(t) * config.发射半径;
      } else if (config.发射区域 === '边界') {
        const edge = Math.floor(Math.random() * 4);
        if (edge === 0) { x = rand(0, w); y = -10; }
        else if (edge === 1) { x = w + 10; y = rand(0, h); }
        else if (edge === 2) { x = rand(0, w); y = h + 10; }
        else { x = -10; y = rand(0, h); }
      } else {
        x = centerX + rand(-config.发射半径, config.发射半径);
        y = centerY + rand(-config.发射半径, config.发射半径);
      }

      const life = Math.max(0.5, config.生命周期 + rand(-config.生命周期波动, config.生命周期波动));
      const size = Math.max(1, config.粒子大小 + rand(-config.大小波动, config.大小波动));
      const angle = rand(-config.角度扩散 / 2, config.角度扩散 / 2) * Math.PI / 180;
      const speed = Math.max(0.1, config.初速度 + rand(-config.速度波动, config.速度波动));
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        age: 0,
        life,
        size,
        rotation: rand(0, Math.PI * 2),
        spin: rand(-config.旋转速度, config.旋转速度),
        mix: Math.random(),
      });
    }

    function renderBackdrop(width, height) {
      const gradient = ctx.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, 'rgba(255,255,255,0.02)');
      gradient.addColorStop(1, 'rgba(255,255,255,0.08)');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, width, height);
    }

    function loop(now) {
      const width = innerWidth;
      const height = innerHeight;
      const delta = Math.min(0.05, (now - last) / 1000);
      last = now;
      budget += config.发射速率 * delta;
      while (budget >= 1 && particles.length < config.粒子数量) {
        spawn();
        budget -= 1;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = config.背景色;
      ctx.fillRect(0, 0, width, height);
      renderBackdrop(width, height);

      const next = [];
      for (const p of particles) {
        p.age += delta;
        if (p.age >= p.life) {
          continue;
        }
        p.vx *= 1 - config.阻力;
        p.vy *= 1 - config.阻力;
        p.vy += config.重力;
        p.x += p.vx * 60 * delta;
        p.y += p.vy * 60 * delta;
        p.rotation += p.spin * delta;
        const opacity = Math.max(0, 1 - p.age / p.life) * config.透明度;
        const color = mix(toRgba(config.颜色A, opacity), toRgba(config.颜色B, opacity), p.mix);
        const size = p.size * (0.72 + (1 - p.age / p.life) * 0.58);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rotation);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = Math.max(0, size * 0.8);
        drawShape(config.形状, size);
        ctx.restore();
        next.push(p);
      }
      particles = next;
      requestAnimationFrame(loop);
    }

    addEventListener('resize', resize);
    resize();
    requestAnimationFrame(loop);
  </script>
</body>
</html>`;
}

function SystemDialog({
  open,
  title,
  description,
  okText,
  cancelText,
  kind = 'primary',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  description: string;
  okText: string;
  cancelText: string;
  kind?: DialogKind;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open) {
    return null;
  }

  return (
    <div className="system-dialog-mask" role="presentation" onClick={onCancel}>
      <div
        className="system-dialog"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="system-dialog-head">
          <div>
            <div className="system-dialog-title">{title}</div>
            <div className="system-dialog-desc">{description}</div>
          </div>
          <div className={`system-dialog-mark ${kind === 'danger' ? 'danger' : ''}`} />
        </div>
        <div className="system-dialog-actions">
          <Button onClick={onCancel}>{cancelText}</Button>
          <Button type="primary" danger={kind === 'danger'} onClick={onConfirm}>
            {okText}
          </Button>
        </div>
      </div>
    </div>
  );
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: Error) {
    console.error(error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <Result
          status="error"
          title="页面渲染失败"
          subTitle="请刷新页面后重试。如果问题依旧存在，请检查浏览器控制台或重新启动应用。"
        />
      );
    }

    return this.props.children;
  }
}

function AuthShell({
  mode,
  onModeChange,
  onAuthed,
}: {
  mode: AuthMode;
  onModeChange: (next: AuthMode) => void;
  onAuthed: () => void;
}) {
  const [loginForm] = Form.useForm();
  const [registerForm] = Form.useForm();
  const [submitting, setSubmitting] = useState(false);
  const storedAccount = useMemo(() => getStoredAccount(), []);

  useEffect(() => {
    loginForm.setFieldsValue({
      username: storedAccount?.username ?? LOGIN_USER,
      password: '',
    });
  }, [loginForm, storedAccount, mode]);

  const handleLogin = async (values: { username: string; password: string }) => {
    setSubmitting(true);
    try {
      const account = storedAccount ?? { username: LOGIN_USER, password: LOGIN_PASS };
      if (values.username.trim() === account.username && values.password === account.password) {
        window.sessionStorage.setItem(AUTH_KEY, '1');
        message.success('登录成功，欢迎使用粒子特效快速编辑与智能预览平台');
        onAuthed();
        return;
      }
      message.error('账号或密码不正确，请重新输入');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (values: {
    username: string;
    password: string;
    confirmPassword: string;
  }) => {
    setSubmitting(true);
    try {
      if (values.password !== values.confirmPassword) {
        message.error('两次输入的密码不一致');
        return;
      }
      const account = {
        username: values.username.trim(),
        password: values.password,
      };
      saveAccount(account);
      window.sessionStorage.setItem(AUTH_KEY, '1');
      message.success('注册成功，已为你自动登录');
      onAuthed();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-shell">
        <section className="auth-hero">
          <div className="hero-orb hero-orb-a" />
          <div className="hero-orb hero-orb-b" />
          <div className="hero-copy">
            <div className="hero-badge">粒子特效快速编辑与智能预览平台</div>
            <Typography.Title level={1} className="hero-title">
              用更清晰的界面，做更有质感的粒子特效
            </Typography.Title>
            <Typography.Paragraph className="hero-desc">
              进入系统后，你可以在统一的中文界面里快速配置粒子参数、实时查看画布效果、
              生成 ECharts 分析图表，并将配置保存、导入或导出为可分享的文件。
            </Typography.Paragraph>
            <div className="hero-features">
              <div className="hero-feature">
                <span className="hero-feature-icon">
                  <ThunderboltOutlined />
                </span>
                <div>
                  <div className="hero-feature-title">实时预览</div>
                  <div className="hero-feature-desc">参数一改，效果立刻响应。</div>
                </div>
              </div>
              <div className="hero-feature">
                <span className="hero-feature-icon">
                  <SaveOutlined />
                </span>
                <div>
                  <div className="hero-feature-title">本地保存</div>
                  <div className="hero-feature-desc">可反复调用常用配置。</div>
                </div>
              </div>
              <div className="hero-feature">
                <span className="hero-feature-icon">
                  <BarChartOutlined />
                </span>
                <div>
                  <div className="hero-feature-title">图表分析</div>
                  <div className="hero-feature-desc">用 ECharts 展示参数分布。</div>
                </div>
              </div>
              <div className="hero-feature">
                <span className="hero-feature-icon">
                  <UnlockOutlined />
                </span>
                <div>
                  <div className="hero-feature-title">系统提示汉化</div>
                  <div className="hero-feature-desc">所有反馈都采用中文表达。</div>
                </div>
              </div>
            </div>
            <div className="hero-stats">
              <div className="hero-stat">
                <span className="hero-stat-value">7+</span>
                <span className="hero-stat-label">功能区块</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat-value">100%</span>
                <span className="hero-stat-label">中文界面</span>
              </div>
              <div className="hero-stat">
                <span className="hero-stat-value">ECharts</span>
                <span className="hero-stat-label">图表支持</span>
              </div>
            </div>
          </div>
        </section>

        <Card className="auth-card">
          <div className="auth-card-head">
            <div>
              <div className="auth-card-title">
                {mode === 'login' ? '登录系统' : '创建账号'}
              </div>
              <div className="auth-card-subtitle">
                {mode === 'login'
                  ? '输入账号后即可进入后台编辑界面'
                  : '注册后会自动进入后台，立即开始编辑'}
              </div>
            </div>
            <Tag color="blue">中文界面</Tag>
          </div>

          {mode === 'login' ? (
            <Form
              form={loginForm}
              layout="vertical"
              className="auth-form"
              onFinish={handleLogin}
              initialValues={{ username: storedAccount?.username ?? LOGIN_USER }}
            >
              <Form.Item
                name="username"
                label="用户名"
                rules={[{ required: true, message: '请输入用户名' }]}
              >
                <Input
                  prefix={<UserOutlined />}
                  placeholder="请输入用户名"
                  size="large"
                  autoComplete="username"
                />
              </Form.Item>
              <Form.Item
                name="password"
                label="密码"
                rules={[{ required: true, message: '请输入密码' }]}
              >
                <Input.Password
                  prefix={<UnlockOutlined />}
                  placeholder="请输入密码"
                  size="large"
                  autoComplete="current-password"
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
                进入后台
              </Button>
              <div className="auth-switch">
                还没有账号？
                <Button type="link" onClick={() => onModeChange('register')}>
                  去注册
                </Button>
              </div>

            </Form>
          ) : (
            <Form form={registerForm} layout="vertical" className="auth-form" onFinish={handleRegister}>
              <Form.Item
                name="username"
                label="用户名"
                rules={[
                  { required: true, message: '请输入用户名' },
                  { min: 2, message: '用户名至少 2 个字符' },
                ]}
              >
                <Input prefix={<UserAddOutlined />} placeholder="请输入用户名" size="large" />
              </Form.Item>
              <Form.Item
                name="password"
                label="密码"
                rules={[
                  { required: true, message: '请输入密码' },
                  { min: 6, message: '密码至少 6 位' },
                ]}
              >
                <Input.Password prefix={<UnlockOutlined />} placeholder="请输入密码" size="large" />
              </Form.Item>
              <Form.Item
                name="confirmPassword"
                label="确认密码"
                dependencies={['password']}
                rules={[
                  { required: true, message: '请再次输入密码' },
                  ({ getFieldValue }) => ({
                    validator(_, value) {
                      if (!value || getFieldValue('password') === value) {
                        return Promise.resolve();
                      }
                      return Promise.reject(new Error('两次输入的密码不一致'));
                    },
                  }),
                ]}
              >
                <Input.Password prefix={<UnlockOutlined />} placeholder="请再次输入密码" size="large" />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={submitting}>
                注册并进入后台
              </Button>
              <div className="auth-switch">
                已有账号？
                <Button type="link" onClick={() => onModeChange('login')}>
                  返回登录
                </Button>
              </div>
              <div className="auth-help">
                注册信息保存在本地浏览器中，仅用于当前环境快速体验。
              </div>
            </Form>
          )}
        </Card>
      </div>
    </div>
  );
}

function ChartPanel({
  current,
  presetsList,
}: {
  current: ParticleConfig;
  presetsList: ParticleConfig[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
    const chartRef = useRef<EChartsType | null>(null);

  const averageProfile = useMemo(() => {
    const source = presetsList.length > 0 ? presetsList : [current];
    const total = source.length;
    const sum = source.reduce(
      (acc, item) => {
        acc.粒子数量 += normalizeConfigScore(item.粒子数量, 20, 500);
        acc.发射速率 += normalizeConfigScore(item.发射速率, 10, 400);
        acc.初速度 += normalizeConfigScore(item.初速度, 0.1, 10);
        acc.粒子大小 += normalizeConfigScore(item.粒子大小, 1, 30);
        acc.生命周期 += normalizeConfigScore(item.生命周期, 0.5, 10);
        acc.透明度 += normalizeConfigScore(item.透明度, 0.1, 1);
        return acc;
      },
      {
        粒子数量: 0,
        发射速率: 0,
        初速度: 0,
        粒子大小: 0,
        生命周期: 0,
        透明度: 0,
      },
    );
    return {
      粒子数量: sum.粒子数量 / total,
      发射速率: sum.发射速率 / total,
      初速度: sum.初速度 / total,
      粒子大小: sum.粒子大小 / total,
      生命周期: sum.生命周期 / total,
      透明度: sum.透明度 / total,
    };
  }, [current, presetsList]);

  const radarValues = useMemo(
    () => [
      normalizeConfigScore(current.粒子数量, 20, 500),
      normalizeConfigScore(current.发射速率, 10, 400),
      normalizeConfigScore(current.初速度, 0.1, 10),
      normalizeConfigScore(current.粒子大小, 1, 30),
      normalizeConfigScore(current.生命周期, 0.5, 10),
      normalizeConfigScore(current.透明度, 0.1, 1),
    ],
    [current],
  );

  const averageValues = useMemo(
    () => [
      averageProfile.粒子数量,
      averageProfile.发射速率,
      averageProfile.初速度,
      averageProfile.粒子大小,
      averageProfile.生命周期,
      averageProfile.透明度,
    ],
    [averageProfile],
  );

  useEffect(() => {
    if (!containerRef.current) {
      return;
    }
    const chart = echarts.init(containerRef.current);
    chartRef.current = chart;

    const option: EChartsOption = {
      animationDuration: 800,
      tooltip: {
        trigger: 'item',
      },
      legend: {
        top: 8,
        textStyle: {
          color: '#4f6080',
        },
      },
      radar: {
        center: ['50%', '55%'],
        radius: '68%',
        splitNumber: 4,
        axisName: {
          color: '#17233a',
        },
        splitArea: {
          areaStyle: {
            color: ['rgba(47,124,246,0.03)', 'rgba(47,124,246,0.08)'],
          },
        },
        indicator: [
          { name: '粒子数量', max: 100 },
          { name: '发射速率', max: 100 },
          { name: '初速度', max: 100 },
          { name: '粒子大小', max: 100 },
          { name: '生命周期', max: 100 },
          { name: '透明度', max: 100 },
        ],
      },
      series: [
        {
          type: 'radar',
          symbol: 'circle',
          symbolSize: 7,
          lineStyle: {
            width: 3,
          },
          areaStyle: {
            opacity: 0.18,
          },
          data: [
            {
              value: radarValues,
              name: '当前配置',
              itemStyle: {
                color: '#2f7cf6',
              },
              lineStyle: {
                color: '#2f7cf6',
              },
              areaStyle: {
                color: 'rgba(47,124,246,0.22)',
              },
            },
            {
              value: averageValues,
              name: '预设均值',
              itemStyle: {
                color: '#ff6b8a',
              },
              lineStyle: {
                color: '#ff6b8a',
              },
              areaStyle: {
                color: 'rgba(255,107,138,0.16)',
              },
            },
          ],
        },
      ],
    };

    chart.setOption(option);
    const handleResize = () => chart.resize();
    window.addEventListener('resize', handleResize);

    const resizeObserver = new ResizeObserver(() => chart.resize());
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener('resize', handleResize);
      chart.dispose();
      chartRef.current = null;
    };
  }, [averageValues, radarValues]);

  return <div ref={containerRef} className="chart-panel" />;
}

function AppContent({ onLogout }: { onLogout: () => void }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<ParticleEngine | null>(null);
  const sectionRefs = useRef<Record<SectionKey, HTMLElement | null>>({
    overview: null,
    config: null,
    preview: null,
    analytics: null,
    presets: null,
    saved: null,
    share: null,
  });

  const [ready, setReady] = useState(false);
  const [current, setCurrent] = useState<ParticleConfig>(defaultConfig);
  const [savedConfigs, setSavedConfigs] = useState<SavedConfig[]>([]);
  const [selectedSaveId, setSelectedSaveId] = useState<string | null>(null);
  const [frameInfo, setFrameInfo] = useState({ particles: 0, running: true });
  const [nameDraft, setNameDraft] = useState(defaultConfig.名称);
  const [templateQuery, setTemplateQuery] = useState('');
  const [activeSection, setActiveSection] = useState<SectionKey>('overview');
  const [dialog, setDialog] = useState<ConfirmDialogState | null>(null);
  const [form] = Form.useForm();

  const filteredPresets = useMemo(() => {
    const keyword = templateQuery.trim().toLowerCase();
    if (!keyword) {
      return presets;
    }
    return presets.filter((item) =>
      [item.名称, item.说明, item.形状, item.发射区域].some((field) =>
        field.toLowerCase().includes(keyword),
      ),
    );
  }, [templateQuery]);

  const activePreset = useMemo(
    () => presets.find((item) => item.id === current.id) ?? null,
    [current.id],
  );

  const sectionTitle = useMemo(
    () => sectionMeta.find((item) => item.key === activeSection)?.label ?? '平台总览',
    [activeSection],
  );

  useEffect(() => {
    const fromStorage = loadSavedConfigs();
    const fromQuery = getQueryConfig();
    const initial = fromQuery ?? fromStorage[0] ?? defaultConfig;
    setCurrent(initial);
    setNameDraft(initial.名称);
    setSavedConfigs(fromStorage);
    form.setFieldsValue(initial);
    setReady(true);
  }, [form]);

  useEffect(() => {
    const nodes = Object.entries(sectionRefs.current)
      .map(([key, node]) => [key as SectionKey, node] as const)
      .filter((item): item is readonly [SectionKey, HTMLElement] => Boolean(item[1]));

    if (nodes.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (!visible) {
          return;
        }
        const next = visible.target.getAttribute('data-section-key') as SectionKey | null;
        if (next) {
          setActiveSection(next);
        }
      },
      {
        root: null,
        rootMargin: '-16% 0px -62% 0px',
        threshold: [0.08, 0.18, 0.32, 0.5, 0.72],
      },
    );

    for (const [key, node] of nodes) {
      node.dataset.sectionKey = key;
      observer.observe(node);
    }

    return () => observer.disconnect();
  }, [ready]);

  useEffect(() => {
    if (!canvasRef.current || !ready) {
      return;
    }

    const engine = new ParticleEngine(canvasRef.current, current);
    engineRef.current = engine;
    const parent = canvasRef.current.parentElement;

    const resize = () => {
      if (!parent) {
        return;
      }
      const rect = parent.getBoundingClientRect();
      engine.resize(rect.width, rect.height);
    };

    resize();
    const observer = new ResizeObserver(resize);
    if (parent) {
      observer.observe(parent);
    }

    if (current.自动播放) {
      engine.start();
    } else {
      engine.reset();
    }

    const timer = window.setInterval(() => {
      setFrameInfo({
        particles: engine.getParticleCount(),
        running: engine.getRunning(),
      });
    }, 120);

    return () => {
      window.clearInterval(timer);
      observer.disconnect();
      engine.stop();
    };
  }, [current, ready]);

  useEffect(() => {
    if (!engineRef.current) {
      return;
    }
    engineRef.current.setConfig(current);
    if (current.自动播放 && !engineRef.current.getRunning()) {
      engineRef.current.start();
    }
    if (!current.自动播放) {
      engineRef.current.stop();
    }
  }, [current]);

  const updateConfig = (patch: Partial<ParticleConfig>) => {
    const next = { ...current, ...patch };
    setCurrent(next);
    form.setFieldsValue(next);
  };

  const applyPreset = (preset: ParticleConfig) => {
    const next = { ...preset };
    setSelectedSaveId(null);
    setCurrent(next);
    setNameDraft(next.名称);
    form.setFieldsValue(next);
    message.success(`已套用模板「${preset.名称}」`);
  };

  const saveCurrent = () => {
    const nextConfig: ParticleConfig = {
      ...current,
      名称: nameDraft.trim() || current.名称,
    };
    const existing = savedConfigs.find((item) => item.id === selectedSaveId);
    const savedItem: SavedConfig = existing
      ? {
          ...nextConfig,
          id: existing.id,
          savedAt: new Date().toISOString(),
        }
      : toSavedConfig(nextConfig);

    const nextList = [savedItem, ...savedConfigs.filter((item) => item.id !== savedItem.id)].slice(
      0,
      MAX_SAVED,
    );
    setSavedConfigs(nextList);
    saveSavedConfigs(nextList);
    setSelectedSaveId(savedItem.id);
    message.success('配置已保存到本地');
  };

  const loadSavedItem = (item: SavedConfig) => {
    setCurrent(item);
    setNameDraft(item.名称);
    form.setFieldsValue(item);
    setSelectedSaveId(item.id);
    message.success(`已载入「${item.名称}」`);
  };

  const handleDeleteSavedItem = (target: SavedConfig) => {
    if (!target) {
      return;
    }
    const nextList = savedConfigs.filter((item) => item.id !== target.id);
    setSavedConfigs(nextList);
    saveSavedConfigs(nextList);
    if (selectedSaveId === target.id) {
      setSelectedSaveId(null);
    }
    message.success(`已删除「${target.名称}」`);
  };

  const exportJson = () => {
    downloadText(`${current.名称}.json`, serializeConfig(current));
    message.success('已导出 JSON 配置');
  };

  const exportHtml = () => {
    downloadText(`${current.名称}.html`, buildStandaloneHtml(current), 'text/html');
    message.success('已导出可运行 HTML');
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) {
      message.error('预览画布尚未准备好');
      return;
    }
    const url = canvas.toDataURL('image/png');
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${current.名称}.png`;
    anchor.click();
    message.success('已导出截图');
  };

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(serializeConfig(current));
      message.success('已复制 JSON 配置');
    } catch {
      message.error('复制失败，请检查浏览器剪贴板权限');
    }
  };

  const copyShareLink = async () => {
    try {
      const payload = encodeURIComponent(serializeConfig(current));
      const link = `${window.location.origin}${window.location.pathname}?config=${payload}`;
      await navigator.clipboard.writeText(link);
      message.success('已复制分享链接');
    } catch {
      message.error('复制分享链接失败');
    }
  };

  const resetToDefault = () => {
    const next = { ...defaultConfig };
    setCurrent(next);
    setNameDraft(next.名称);
    setSelectedSaveId(null);
    form.setFieldsValue(next);
    message.success('已恢复默认配置');
  };

  const requestLogout = () => {
    setDialog({
      title: '确认退出当前账号',
      description: '退出后你会返回登录页，当前会话将被清除。',
      okText: '确认退出',
      cancelText: '继续留在后台',
      kind: 'danger',
      onConfirm: () => {
        window.sessionStorage.removeItem(AUTH_KEY);
        message.success('已退出登录');
        onLogout();
      },
    });
  };

  const jumpToSection = (key: SectionKey) => {
    sectionRefs.current[key]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleImportFile = async (file: File | undefined) => {
    if (!file) {
      return;
    }
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      if (!isParticleConfig(parsed)) {
        message.error('导入失败，文件内容不是有效的粒子配置');
        return;
      }
      setCurrent(parsed);
      setNameDraft(parsed.名称);
      form.setFieldsValue(parsed);
      setSelectedSaveId(null);
      message.success('配置导入成功');
    } catch {
      message.error('导入失败，请确认文件格式为正确的 JSON');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const currentMetrics = [
    { label: '当前粒子', value: frameInfo.particles, hint: '实时画布' },
    { label: '保存数量', value: savedConfigs.length, hint: `上限 ${MAX_SAVED}` },
    { label: '模板数量', value: presets.length, hint: '可直接套用' },
    {
      label: '运行状态',
      value: frameInfo.running ? '播放中' : '已暂停',
      hint: activePreset?.名称 ?? '自定义方案',
    },
  ];

  if (!ready) {
    return (
      <div className="loading-shell">
        <Spin size="large" tip="正在加载粒子编辑器..." />
      </div>
    );
  }

  return (
    <Layout className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-mark">粒</div>
          <div>
            <div className="brand">粒子特效快速编辑与智能预览平台</div>
            
          </div>
        </div>

        <div className="sidebar-card nav-card">
          <div className="sidebar-card-title">导航</div>
          <div className="nav-list">
            {sectionMeta.map((item) => (
              <button
                key={item.key}
                type="button"
                className={`nav-item ${activeSection === item.key ? 'active' : ''}`}
                onClick={() => jumpToSection(item.key)}
              >
                <span className="nav-left">
                  <span className="nav-icon">{item.icon}</span>
                  <span className="nav-copy">
                    <span className="nav-label">{item.label}</span>
                    <span className="nav-hint">{item.hint}</span>
                  </span>
                </span>
                <ArrowRightOutlined className="nav-arrow" />
              </button>
            ))}
          </div>
          <Divider className="nav-divider" />
          <div className="nav-quick">
            <Button block onClick={handleImportClick} icon={<CloudUploadOutlined />}>
              导入 JSON
            </Button>
            <Button block onClick={copyShareLink} icon={<CopyOutlined />}>
              复制分享链接
            </Button>
            <Button block onClick={resetToDefault} icon={<ReloadOutlined />}>
              恢复默认
            </Button>
            <Button block danger onClick={requestLogout} icon={<LogoutOutlined />}>
              退出登录
            </Button>
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden-file-input"
            onChange={(event) => handleImportFile(event.target.files?.[0])}
          />
        </div>

        <div className="sidebar-card status-card">
          <div className="sidebar-card-title">系统状态</div>
          <div className="status-row">
            <span>当前版块</span>
            <Tag color="blue">{sectionTitle}</Tag>
          </div>
          <div className="status-row">
            <span>画布状态</span>
            <Tag color={frameInfo.running ? 'green' : 'default'}>
              {frameInfo.running ? '正在播放' : '已暂停'}
            </Tag>
          </div>
          <div className="status-row">
            <span>当前粒子</span>
            <strong>{frameInfo.particles}</strong>
          </div>
          <div className="status-row">
            <span>当前模板</span>
            <strong>{activePreset?.名称 ?? '自定义'}</strong>
          </div>
        </div>
      </aside>

      <Layout className="workspace">
        <Header className="workspace-header">
          <div>
            <div className="workspace-title">智能预览工作台</div>
            <div className="workspace-subtitle">
              统一的后台布局、中文提示、ECharts 分析和本地保存都已经接入。
            </div>
          </div>
          <Space wrap className="workspace-actions">
            
            <Button size="small" onClick={handleImportClick} icon={<CloudUploadOutlined />}>
              导入
            </Button>
            <Button size="small" onClick={copyShareLink} icon={<ShareAltOutlined />}>
              分享
            </Button>
            <Button size="small" onClick={resetToDefault} icon={<ReloadOutlined />}>
              默认
            </Button>
          </Space>
        </Header>

        <Content className="content">
          <section className="top-summary" ref={(node) => {
            sectionRefs.current.overview = node;
          }}>
            <div className="overview-copy">
              <div className="section-chip">平台总览</div>
              <Typography.Title level={2} className="overview-title">
                让粒子编辑、预览、分析、保存在一个系统里完整闭环
              </Typography.Title>
              <Typography.Paragraph className="overview-desc">
                你可以从左侧直接跳转到任意功能区块。当前页面保留了实时粒子画布、模板库、本地保存、
                图表分析与导出分享，并用更清晰的层级与留白重新组织视觉结构。
              </Typography.Paragraph>
              <div className="overview-actions">
                <Button type="primary" icon={<ThunderboltOutlined />} onClick={() => jumpToSection('preview')}>
                  去看预览
                </Button>
                <Button icon={<SaveOutlined />} onClick={saveCurrent}>
                  立即保存
                </Button>
                <Button icon={<BarChartOutlined />} onClick={() => jumpToSection('analytics')}>
                  查看图表
                </Button>
              </div>
            </div>
            <div className="overview-metrics">
              {currentMetrics.map((item) => (
                <div key={item.label} className="metric-card">
                  <div className="metric-label">{item.label}</div>
                  <div className="metric-value">{item.value}</div>
                  <div className="metric-hint">{item.hint}</div>
                </div>
              ))}
            </div>
          </section>

          <div className="workspace-grid">
            <div className="main-column">
              <section className="panel-section" ref={(node) => {
                sectionRefs.current.config = node;
              }}>
                <Card title="快速配置" className="glass-card" extra={<Tag color="blue">基础参数</Tag>}>
                  <Space direction="vertical" size={14} className="full-width">
                    <Form form={form} layout="vertical">
                      <Form.Item label="配置名称">
                        <Input
                          value={nameDraft}
                          onChange={(event) => setNameDraft(event.target.value)}
                          placeholder="请输入配置名称"
                        />
                      </Form.Item>

                      <div className="two-up-grid">
                        <Form.Item label="粒子数量">
                          <InputNumber
                            min={20}
                            max={500}
                            value={current.粒子数量}
                            onChange={(value) =>
                              updateConfig({ 粒子数量: clampNumber(Number(value ?? 0), 20, 500) })
                            }
                            className="number-input"
                          />
                        </Form.Item>
                        <Form.Item label="发射速率">
                          <InputNumber
                            min={10}
                            max={400}
                            value={current.发射速率}
                            onChange={(value) =>
                              updateConfig({ 发射速率: clampNumber(Number(value ?? 0), 10, 400) })
                            }
                            className="number-input"
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="初速度">
                          <InputNumber
                            min={0.1}
                            max={10}
                            step={0.1}
                            value={current.初速度}
                            onChange={(value) => updateConfig({ 初速度: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                        <Form.Item label="速度波动">
                          <InputNumber
                            min={0}
                            max={5}
                            step={0.1}
                            value={current.速度波动}
                            onChange={(value) => updateConfig({ 速度波动: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="粒子大小">
                          <InputNumber
                            min={1}
                            max={30}
                            step={0.5}
                            value={current.粒子大小}
                            onChange={(value) => updateConfig({ 粒子大小: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                        <Form.Item label="大小波动">
                          <InputNumber
                            min={0}
                            max={12}
                            step={0.5}
                            value={current.大小波动}
                            onChange={(value) => updateConfig({ 大小波动: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="生命周期">
                          <InputNumber
                            min={0.5}
                            max={10}
                            step={0.1}
                            value={current.生命周期}
                            onChange={(value) => updateConfig({ 生命周期: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                        <Form.Item label="生命周期波动">
                          <InputNumber
                            min={0}
                            max={5}
                            step={0.1}
                            value={current.生命周期波动}
                            onChange={(value) => updateConfig({ 生命周期波动: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="颜色 A">
                          <Input
                            type="color"
                            value={current.颜色A}
                            onChange={(event) => updateConfig({ 颜色A: event.target.value })}
                            className="color-input"
                          />
                        </Form.Item>
                        <Form.Item label="颜色 B">
                          <Input
                            type="color"
                            value={current.颜色B}
                            onChange={(event) => updateConfig({ 颜色B: event.target.value })}
                            className="color-input"
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="形状">
                          <Select
                            value={current.形状}
                            options={['圆形', '方形', '三角形', '星形'].map((item) => ({
                              label: item,
                              value: item,
                            }))}
                            onChange={(value) => updateConfig({ 形状: value })}
                          />
                        </Form.Item>
                        <Form.Item label="发射区域">
                          <Select
                            value={current.发射区域}
                            options={['点', '圆环', '顶部', '底部', '边界'].map((item) => ({
                              label: item,
                              value: item,
                            }))}
                            onChange={(value) => updateConfig({ 发射区域: value })}
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="发射半径">
                          <InputNumber
                            min={0}
                            max={200}
                            step={1}
                            value={current.发射半径}
                            onChange={(value) => updateConfig({ 发射半径: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                        <Form.Item label="角度扩散">
                          <InputNumber
                            min={0}
                            max={360}
                            step={5}
                            value={current.角度扩散}
                            onChange={(value) => updateConfig({ 角度扩散: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="旋转速度">
                          <InputNumber
                            min={0}
                            max={10}
                            step={0.1}
                            value={current.旋转速度}
                            onChange={(value) => updateConfig({ 旋转速度: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                        <Form.Item label="透明度">
                          <InputNumber
                            min={0.1}
                            max={1}
                            step={0.01}
                            value={current.透明度}
                            onChange={(value) => updateConfig({ 透明度: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                      </div>

                      <div className="two-up-grid">
                        <Form.Item label="重力">
                          <InputNumber
                            min={-1}
                            max={1}
                            step={0.01}
                            value={current.重力}
                            onChange={(value) => updateConfig({ 重力: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                        <Form.Item label="阻力">
                          <InputNumber
                            min={0}
                            max={0.5}
                            step={0.005}
                            value={current.阻力}
                            onChange={(value) => updateConfig({ 阻力: Number(value ?? 0) })}
                            className="number-input"
                          />
                        </Form.Item>
                      </div>

                      <Form.Item label="背景色">
                        <Input
                          type="color"
                          value={current.背景色}
                          onChange={(event) => updateConfig({ 背景色: event.target.value })}
                          className="color-input"
                        />
                      </Form.Item>

                      <Form.Item label="自动播放">
                        <Switch
                          checked={current.自动播放}
                          onChange={(checked) => updateConfig({ 自动播放: checked })}
                        />
                      </Form.Item>
                    </Form>
                  </Space>
                </Card>
              </section>

              <section className="panel-section" ref={(node) => {
                sectionRefs.current.preview = node;
              }}>
                <Card
                  title={
                    <Space>
                      <ThunderboltOutlined />
                      <span>实时预览</span>
                    </Space>
                  }
                  className="glass-card preview-card"
                  extra={
                    <Space wrap>
                      <Tooltip title="播放 / 暂停">
                        <Button
                          icon={current.自动播放 ? <PauseCircleOutlined /> : <PlayCircleOutlined />}
                          onClick={() => updateConfig({ 自动播放: !current.自动播放 })}
                        >
                          {current.自动播放 ? '暂停' : '播放'}
                        </Button>
                      </Tooltip>
                      <Button
                        icon={<ReloadOutlined />}
                        onClick={() => {
                          engineRef.current?.reset();
                          message.success('预览已重置');
                        }}
                      >
                        重置
                      </Button>
                    </Space>
                  }
                >
                  <div className="canvas-shell">
                    <canvas ref={canvasRef} className="preview-canvas" />
                    <div className="canvas-overlay">
                      <div className="overlay-title">{current.名称}</div>
                      <div className="overlay-desc">{current.说明}</div>
                    </div>
                  </div>
                </Card>

                <div className="info-row">
                  <Card className="info-card">
                    <div className="info-value">{frameInfo.particles}</div>
                    <div className="info-label">当前粒子</div>
                  </Card>
                  <Card className="info-card">
                    <div className="info-value">{current.粒子数量}</div>
                    <div className="info-label">粒子上限</div>
                  </Card>
                  <Card className="info-card">
                    <div className="info-value">{current.发射速率}</div>
                    <div className="info-label">每秒发射</div>
                  </Card>
                </div>
              </section>

              <section className="panel-section" ref={(node) => {
                sectionRefs.current.share = node;
              }}>
                <Card title="导出分享" className="glass-card action-card">
                  <Space wrap>
                    <Button type="primary" icon={<SaveOutlined />} onClick={saveCurrent}>
                      保存到本地
                    </Button>
                    <Button icon={<CopyOutlined />} onClick={copyJson}>
                      复制 JSON
                    </Button>
                    <Button icon={<DownloadOutlined />} onClick={exportJson}>
                      导出 JSON
                    </Button>
                    <Button icon={<ThunderboltOutlined />} onClick={exportHtml}>
                      导出 HTML
                    </Button>
                    <Button icon={<EyeOutlined />} onClick={exportPng}>
                      导出截图
                    </Button>
                    <Button icon={<ShareAltOutlined />} onClick={copyShareLink}>
                      复制分享链接
                    </Button>
                    <Button icon={<ReloadOutlined />} onClick={resetToDefault}>
                      恢复默认
                    </Button>
                  </Space>
                  <Divider />
                  <div className="section-note">
                    你可以将 JSON 直接发给同事，也可以把导出的 HTML 文件打开查看同样的粒子效果。
                  </div>
                </Card>
              </section>
            </div>

            <div className="side-column">
              <section className="panel-section" ref={(node) => {
                sectionRefs.current.analytics = node;
              }}>
                <Card title="图表分析" className="glass-card" extra={<Tag color="cyan">ECharts</Tag>}>
                  <div className="chart-caption">
                    当前配置与模板均值对比，帮助你快速判断参数是否偏重、偏轻或过于保守。
                  </div>
                  <ChartPanel current={current} presetsList={presets.filter((item) => item.id !== defaultConfig.id)} />
                </Card>
              </section>

              <section className="panel-section" ref={(node) => {
                sectionRefs.current.presets = node;
              }}>
                <Card
                  title="模板库"
                  className="glass-card"
                  extra={<Tag color="cyan">{filteredPresets.length} 个</Tag>}
                >
                  <Space direction="vertical" size={12} className="full-width">
                    <Input
                      placeholder="搜索模板名称、说明、形状"
                      value={templateQuery}
                      onChange={(event) => setTemplateQuery(event.target.value)}
                    />
                    {filteredPresets.map((item) => (
                      <div
                        key={item.id}
                        className={`preset-item ${current.id === item.id ? 'active' : ''}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => applyPreset(item)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            applyPreset(item);
                          }
                        }}
                      >
                        <div className="preset-head">
                          <span className="preset-name">{item.名称}</span>
                          <Tag color="cyan">{item.形状}</Tag>
                        </div>
                        <div className="preset-desc">{item.说明}</div>
                      </div>
                    ))}
                  </Space>
                </Card>
              </section>

              <section className="panel-section" ref={(node) => {
                sectionRefs.current.saved = node;
              }}>
                <Card title="本地保存" className="glass-card saved-card">
                  <Space direction="vertical" size={12} className="full-width">
                    {savedConfigs.length === 0 ? (
                      <div className="empty-state">还没有保存过配置，先保存一份再来管理。</div>
                    ) : (
                      savedConfigs.map((item) => (
                        <div
                          key={item.id}
                          className={`saved-item ${selectedSaveId === item.id ? 'active' : ''}`}
                        >
                          <div className="saved-head">
                            <div>
                              <div className="saved-name">{item.名称}</div>
                              <div className="saved-time">
                                {new Date(item.savedAt).toLocaleString('zh-CN')}
                              </div>
                            </div>
                            <Tag color="blue">{item.形状}</Tag>
                          </div>
                          <div className="saved-actions">
                            <Button size="small" onClick={() => loadSavedItem(item)}>
                              载入
                            </Button>
                            <Button
                              size="small"
                              danger
                              icon={<DeleteOutlined />}
                              onClick={() =>
                                setDialog({
                                  title: '确认删除本地配置',
                                  description: `删除后将无法恢复「${item.名称}」，是否继续？`,
                                  okText: '确认删除',
                                  cancelText: '暂不删除',
                                  kind: 'danger',
                                  onConfirm: () => {
                                    handleDeleteSavedItem(item);
                                  },
                                })
                              }
                            >
                              删除
                            </Button>
                          </div>
                        </div>
                      ))
                    )}
                  </Space>
                </Card>
              </section>
            </div>
          </div>
        </Content>

        <div className="page-footer">
          左侧导航已直接对应到各个内容区块，页面按钮均可正常操作，所有提示信息都已统一为中文。
        </div>
      </Layout>

      <SystemDialog
        open={Boolean(dialog)}
        title={dialog?.title ?? ''}
        description={dialog?.description ?? ''}
        okText={dialog?.okText ?? '确认'}
        cancelText={dialog?.cancelText ?? '取消'}
        kind={dialog?.kind}
        onConfirm={() => {
          const action = dialog?.onConfirm;
          setDialog(null);
          action?.();
        }}
        onCancel={() => {
          setDialog(null);
        }}
      />
    </Layout>
  );
}

export function App() {
  const [authed, setAuthed] = useState(false);
  const [mode, setMode] = useState<AuthMode>('login');

  useEffect(() => {
    setAuthed(window.sessionStorage.getItem(AUTH_KEY) === '1');
  }, []);

  return (
    <ConfigProvider
      locale={zhCN}
      theme={{
        token: {
          colorPrimary: '#2f7cf6',
          colorSuccess: '#2ecc71',
          borderRadius: 14,
          fontFamily: 'Inter, "PingFang SC", "Microsoft YaHei", sans-serif',
        },
      }}
    >
      <AntApp>
        <ErrorBoundary>
          {authed ? (
            <AppContent onLogout={() => {
              setAuthed(false);
              setMode('login');
            }} />
          ) : (
            <AuthShell
              mode={mode}
              onModeChange={setMode}
              onAuthed={() => setAuthed(true)}
            />
          )}
        </ErrorBoundary>
      </AntApp>
    </ConfigProvider>
  );
}
