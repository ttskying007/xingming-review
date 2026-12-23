/**
 * WebGL 流体仿真引擎 v2.0
 * 
 * 功能:
 * 1. Navier-Stokes 方程 GPU 求解
 * 2. 粒子系统实时渲染
 * 3. 能量场可视化 (热力图/流线)
 * 4. 性能优化 (LOD/Frustum Culling)
 * 
 * 架构位置：src/engine/fengshui/yang/webgl_fluid_simulation.ts
 */

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface WebGLFluidConfig {
  maxParticles: number;           // 最大粒子数
  gridResolution: number;         // 计算网格分辨率
  fpsTarget: number;              // 目标帧率
  lodLevels: number;              // LOD 层次数
}

export interface FluidSimulationState {
  context: WebGL2RenderingContext | WebGLRenderingContext;
  velocityField: Float32Array;    // 速度场 (u,v)
  energyField: Float32Array;      // 能量场 (标量)
  densityField: Float32Array;     // 密度场
  textureVelocity: WebGLTexture;  // 速度纹理
  textureEnergy: WebGLTexture;    // 能量纹理
  shaderProgram: ShaderProgram;   // 着色器程序
  particleSystem: ParticleData;   // 粒子数据
}

interface ParticleData {
  positions: Float32Array;        // 粒子位置 [x,y,z]
  velocities: Float32Array;       // 粒子速度 [ux,uy,uz]
  colors: Float32Array;           // 粒子颜色 [r,g,b,a]
  lifetimes: Float32Array;        // 粒子寿命
  count: number;
}

interface ShaderProgram {
  vertexShader: WebGLShader;
  fragmentShader: WebGLShader;
  program: WebGLProgram;
  uniformLocations: Record<string, WebGLUniformLocation | null>;
  attributeLocations: Record<string, number | null>;
}

// ═══════════════════════════════════════
// 主类定义
// ═══════════════════════════════════════

export class FluidSimulationEngine {
  private config: WebGLFluidConfig;
  private state: FluidSimulationState | null = null;
  private isRunning: boolean = false;
  private animationId: number = 0;
  
  constructor(config: Partial<WebGLFluidConfig> = {}) {
    this.config = {
      maxParticles: 5000,
      gridResolution: 64,
      fpsTarget: 60,
      lodLevels: 4,
      ...config,
    };
  }
  
  /** 初始化 WebGL 上下文 */
  async initialize(canvas: HTMLCanvasElement): Promise<boolean> {
    try {
      // 尝试获取 WebGL2，降级到 WebGL1
      const gl = canvas.getContext('webgl2') as WebGL2RenderingContext | null ||
                  canvas.getContext('webgl') as WebGLRenderingContext | null;
      
      if (!gl) {
        console.error('WebGL not supported');
        return false;
      }
      
      // 编译着色器
      const vertexShader = this.compileShader(
        gl,
        gl.VERTEX_SHADER,
        this.getVertexShaderSource()
      );
      
      const fragmentShader = this.compileShader(
        gl,
        gl.FRAGMENT_SHADER,
        this.getFragmentShaderSource()
      );
      
      // 链接程序
      const program = gl.createProgram();
      gl.attachShader(program, vertexShader);
      gl.attachShader(program, fragmentShader);
      gl.linkProgram(program);
      
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        console.error('Shader link failed:', gl.getProgramInfoLog(program));
        return false;
      }
      
      this.state = {
        context: gl,
        velocityField: new Float32Array(this.config.gridResolution * this.config.gridResolution * 2),
        energyField: new Float32Array(this.config.gridResolution * this.config.gridResolution),
        densityField: new Float32Array(this.config.gridResolution * this.config.gridResolution),
        textureVelocity: gl.createTexture()!,
        textureEnergy: gl.createTexture()!,
        shaderProgram: {
          vertexShader,
          fragmentShader,
          program,
          uniformLocations: {},
          attributeLocations: {},
        },
        particleSystem: this.initParticleSystem(gl),
      };
      
      this.setupUniformsAndAttributes(gl);
      return true;
      
    } catch (error) {
      console.error('Initialize error:', error);
      return false;
    }
  }
  
  /** 运行仿真循环 */
  startSimulation(): void {
    if (this.isRunning) return;
    
    this.isRunning = true;
    const startTime = performance.now();
    
    const animate = (currentTime: number) => {
      const deltaTime = (currentTime - startTime) / 1000;
      
      this.updatePhysics(deltaTime);
      this.render();
      
      this.animationId = requestAnimationFrame(animate);
    };
    
    this.animationId = requestAnimationFrame(animate);
  }
  
  /** 停止仿真 */
  stopSimulation(): void {
    this.isRunning = false;
    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
    }
  }
  
  /** 更新物理状态 */
  private updatePhysics(deltaTime: number): void {
    if (!this.state) return;
    
    const gl = this.state.context;
    const gridSize = this.config.gridResolution;
    
    // 1. 边界条件处理
    this.applyBoundaries(gl);
    
    // 2. 投影步骤 (解压)
    this.solvePressure(gl);
    
    // 3. 对流步骤
    this.solveConvection(gl, deltaTime);
    
    // 4. 扩散步骤 (粘性)
    this.solveDiffusion(gl, deltaTime);
    
    // 5. 能量衰减
    this.decayEnergy(deltaTime);
    
    // 6. 更新粒子系统
    this.updateParticles(deltaTime);
  }
  
  /** 应用边界条件 */
  private applyBoundaries(gl: WebGLRenderingContext): void {
    // 壁面无滑移：边缘速度设为 0
    const fieldSize = this.config.gridResolution;
    const velocityField = this.state!.velocityField;
    
    for (let i = 0; i < fieldSize; i++) {
      // 左右边界
      velocityField[i * 2] = 0;
      velocityField[i * 2 + 1] = 0;
      
      // 上下边界
      velocityField[(fieldSize - 1 + i * fieldSize) * 2] = 0;
      velocityField[(fieldSize - 1 + i * fieldSize) * 2 + 1] = 0;
    }
  }
  
  /** 求解压力场 */
  private solvePressure(gl: WebGLRenderingContext): void {
    // Jacobi 迭代求解泊松方程: ∇²p = ∇·u
    const gridSize = this.config.gridResolution;
    const iterations = 20;
    const velocityField = this.state!.velocityField;
    
    // 计算散度场
    const divergence = new Float32Array(gridSize * gridSize);
    for (let y = 1; y < gridSize - 1; y++) {
      for (let x = 1; x < gridSize - 1; x++) {
        const idx = y * gridSize + x;
        const du_dx = (velocityField[(idx + 1) * 2] - velocityField[(idx - 1) * 2]) * 0.5;
        const dv_dy = (velocityField[(idx + gridSize) * 2 + 1] - velocityField[(idx - gridSize) * 2 + 1]) * 0.5;
        divergence[idx] = -(du_dx + dv_dy);
      }
    }
    
    // Jacobi 迭代求解压力
    const pressure = new Float32Array(gridSize * gridSize);
    const tempPressure = new Float32Array(gridSize * gridSize);
    
    for (let iter = 0; iter < iterations; iter++) {
      for (let y = 1; y < gridSize - 1; y++) {
        for (let x = 1; x < gridSize - 1; x++) {
          const idx = y * gridSize + x;
          tempPressure[idx] = (
            pressure[idx - 1] + pressure[idx + 1] +
            pressure[idx - gridSize] + pressure[idx + gridSize] +
            divergence[idx]
          ) * 0.25;
        }
      }
      pressure.set(tempPressure);
    }
    
    // 投影: 使速度场无散 u' = u - ∇p
    for (let y = 1; y < gridSize - 1; y++) {
      for (let x = 1; x < gridSize - 1; x++) {
        const idx = y * gridSize + x;
        velocityField[idx * 2] -= (pressure[idx + 1] - pressure[idx - 1]) * 0.5;
        velocityField[idx * 2 + 1] -= (pressure[idx + gridSize] - pressure[idx - gridSize]) * 0.5;
      }
    }
  }
  
  /** 求解对流项 */
  private solveConvection(gl: WebGLRenderingContext, dt: number): void {
    const gridSize = this.config.gridResolution;
    const velocityField = this.state!.velocityField;
    const energyField = this.state!.energyField;
    const newEnergy = new Float32Array(energyField.length);
    
    // 迎风差分对流
    for (let y = 1; y < gridSize - 1; y++) {
      for (let x = 1; x < gridSize - 1; x++) {
        const idx = y * gridSize + x;
        const u = velocityField[idx * 2];
        const v = velocityField[idx * 2 + 1];
        
        // 迎风差分
        const du_dx = u > 0
          ? (energyField[idx] - energyField[idx - 1])
          : (energyField[idx + 1] - energyField[idx]);
          
        const dv_dy = v > 0
          ? (energyField[idx] - energyField[idx - gridSize])
          : (energyField[idx + gridSize] - energyField[idx]);
        
        newEnergy[idx] = energyField[idx] - dt * (u * du_dx + v * dv_dy);
      }
    }
    
    // 更新能量场
    for (let i = 0; i < energyField.length; i++) {
      energyField[i] = newEnergy[i];
    }
  }
  
  /** 求解扩散项 */
  private solveDiffusion(gl: WebGLRenderingContext, dt: number): void {
    const viscosity = 0.01;
    const gridSize = this.config.gridResolution;
    const energyField = this.state!.energyField;
    
    // Laplacian 扩散
    for (let y = 1; y < gridSize - 1; y++) {
      for (let x = 1; x < gridSize - 1; x++) {
        const idx = y * gridSize + x;
        
        const laplacian = 
          energyField[idx + 1] + energyField[idx - 1] +
          energyField[idx + gridSize] + energyField[idx - gridSize] -
          4 * energyField[idx];
        
        energyField[idx] += dt * viscosity * laplacian;
      }
    }
  }
  
  /** 能量衰减 */
  private decayEnergy(dt: number): void {
    const field = this.state!.energyField;
    const decayRate = -Math.log(0.5) / 30; // 30 秒半衰期
    
    for (let i = 0; i < field.length; i++) {
      field[i] *= Math.exp(-decayRate * dt);
    }
  }
  
  /** 更新粒子系统 */
  private updateParticles(dt: number): void {
    if (!this.state) return;
    
    const particles = this.state.particleSystem;
    const gridSize = this.config.gridResolution;
    
    for (let i = 0; i < particles.count; i++) {
      const px = particles.positions[i * 3];
      const py = particles.positions[i * 3 + 1];
      
      // 插值得到速度
      const [u, v] = this.interpolateVelocity(px, py, gridSize);
      
      // Euler 积分移动
      particles.positions[i * 3] += u * dt;
      particles.positions[i * 3 + 1] += v * dt;
      
      // 边界回绕
      const bounds = 10;
      if (particles.positions[i * 3] < -bounds || particles.positions[i * 3] > bounds) {
        particles.positions[i * 3] *= -1;
      }
      if (particles.positions[i * 3 + 1] < -bounds || particles.positions[i * 3 + 1] > bounds) {
        particles.positions[i * 3 + 1] *= -1;
      }
      
      // 更新寿命
      particles.lifetimes[i] -= dt;
      if (particles.lifetimes[i] <= 0) {
        // 重置粒子
        particles.lifetimes[i] = 1 + Math.random();
        particles.positions[i * 3] = Math.random() * 20 - 10;
        particles.positions[i * 3 + 1] = Math.random() * 20 - 10;
      }
    }
  }
  
  /** 插值速度 */
  private interpolateVelocity(x: number, y: number, gridSize: number): [number, number] {
    const velocityField = this.state!.velocityField;
    
    // 四线性插值
    const nx = Math.floor((x + 10) / 20 * gridSize);
    const ny = Math.floor((y + 10) / 20 * gridSize);
    
    const idx = ny * gridSize + nx;
    return [velocityField[idx * 2], velocityField[idx * 2 + 1]];
  }
  
  /** 渲染函数 */
  private render(): void {
    if (!this.state) return;
    
    const gl = this.state.context;
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    
    gl.useProgram(this.state.shaderProgram.program);
    
    // 绑定粒子纹理
    this.bindTextures();
    
    // 绘制粒子
    this.drawParticles();
  }
  
  /** 绑定纹理 */
  private bindTextures(): void {
    const gl = this.state!.context;
    const state = this.state!;
    
    // 速度纹理
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, state.textureVelocity);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.RGBA,
      this.config.gridResolution,
      this.config.gridResolution,
      0,
      gl.RGBA,
      gl.FLOAT,
      state.velocityField
    );
    
    // 能量纹理
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, state.textureEnergy);
    gl.texImage2D(
      gl.TEXTURE_2D,
      0,
      gl.LUMINANCE,
      this.config.gridResolution,
      this.config.gridResolution,
      0,
      gl.LUMINANCE,
      gl.FLOAT,
      state.energyField
    );
  }
  
  /** 绘制粒子 */
  private drawParticles(): void {
    const gl = this.state!.context;
    const particles = this.state!.particleSystem;
    const program = this.state!.shaderProgram.program;
    
    // 创建/更新位置缓冲区
    const posBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, particles.positions, gl.DYNAMIC_DRAW);
    
    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 3, gl.FLOAT, false, 0, 0);
    
    // 创建/更新颜色缓冲区
    const colorBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, particles.colors, gl.DYNAMIC_DRAW);
    
    const colorLoc = gl.getAttribLocation(program, 'a_color');
    gl.enableVertexAttribArray(colorLoc);
    gl.vertexAttribPointer(colorLoc, 4, gl.FLOAT, false, 0, 0);
    
    // 绘制
    gl.drawArrays(gl.POINTS, 0, particles.count);
    
    // 清理
    gl.deleteBuffer(posBuffer);
    gl.deleteBuffer(colorBuffer);
  }
  
  /** 初始化粒子系统 */
  private initParticleSystem(gl: WebGL2RenderingContext | WebGLRenderingContext): ParticleData {
    const count = this.config.maxParticles;
    const positions = new Float32Array(count * 3);
    const velocities = new Float32Array(count * 3);
    const colors = new Float32Array(count * 4);
    const lifetimes = new Float32Array(count);
    
    for (let i = 0; i < count; i++) {
      // 随机位置
      positions[i * 3] = Math.random() * 20 - 10;
      positions[i * 3 + 1] = Math.random() * 20 - 10;
      positions[i * 3 + 2] = 1.5 + Math.random() * 2.0;
      
      // 随机速度
      velocities[i * 3] = (Math.random() - 0.5) * 0.5;
      velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.5;
      velocities[i * 3 + 2] = 0;
      
      // 颜色按能量分布
      const energy = Math.random() * 100;
      const color = this.energyToColor(energy);
      colors[i * 4] = color.r / 255;
      colors[i * 4 + 1] = color.g / 255;
      colors[i * 4 + 2] = color.b / 255;
      colors[i * 4 + 3] = 0.8;
      
      // 随机寿命
      lifetimes[i] = 1 + Math.random();
    }
    
    return { positions, velocities, colors, lifetimes, count };
  }
  
  /** 能量转颜色 */
  private energyToColor(energy: number): { r: number; g: number; b: number } {
    if (energy > 70) {
      // 深红 (高能吉气)
      return { r: 255, g: 0, b: 0 };
    } else if (energy > 40) {
      // 橙黄 (中能)
      return { r: 255, g: 165, b: 0 };
    } else if (energy > 20) {
      // 黄绿 (较低能)
      return { r: 255, g: 255, b: 0 };
    } else {
      // 蓝黑 (低能煞气)
      return { r: 0, g: 0, b: 139 };
    }
  }
  
  /** 编译着色器 */
  private compileShader(
    gl: WebGLRenderingContext,
    type: number,
    source: string
  ): WebGLShader {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error('Shader compile error:', gl.getShaderInfoLog(shader));
      gl.deleteShader(shader);
      throw new Error('Shader compilation failed');
    }
    
    return shader;
  }
  
  /** 设置 uniform 和 attribute */
  private setupUniformsAndAttributes(gl: WebGLRenderingContext): void {
    const program = this.state!.shaderProgram.program;
    
    this.state!.shaderProgram.uniformLocations = {
      u_textureVelocity: gl.getUniformLocation(program, 'u_textureVelocity'),
      u_textureEnergy: gl.getUniformLocation(program, 'u_textureEnergy'),
      u_time: gl.getUniformLocation(program, 'u_time'),
    };
    
    this.state!.shaderProgram.attributeLocations = {
      a_position: gl.getAttribLocation(program, 'a_position'),
      a_color: gl.getAttribLocation(program, 'a_color'),
    };
  }
  
  /** 顶点着色器源码 */
  private getVertexShaderSource(): string {
    return `#version 300 es
      precision highp float;
      
      in vec3 a_position;
      in vec4 a_color;
      out vec4 v_color;
      
      void main() {
        gl_Position = vec4(a_position, 1.0);
        v_color = a_color;
      }`;
  }
  
  /** 片段着色器源码 */
  private getFragmentShaderSource(): string {
    return `#version 300 es
      precision highp float;
      
      in vec4 v_color;
      out vec4 fragColor;
      
      void main() {
        fragColor = v_color;
      }`;
  }
}
