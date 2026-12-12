/**
 * The syllabus: nine modules in the order they should be studied.
 * `weeks` is the default time budget used to build the week-by-week plan
 * (it can be changed later from the Roadmap page).
 */
export const ROADMAP = [
  {
    slug: 'linux',
    title: 'Linux & Command Line Foundations',
    weeks: 2,
    summary:
      'Get fluent in the terminal: navigating the file system, managing permissions and processes, and writing small shell scripts.',
    why: 'Almost every server, container and pipeline runs Linux — the command line is the surface you work on every day.',
    topics: [
      {
        title: 'File system hierarchy & navigation',
        points: [
          'File system hierarchy (/etc, /var, /home, /proc)',
          'File and directory navigation',
          'Creating, moving, copying and removing files',
        ],
      },
      {
        title: 'Permissions, users & groups',
        points: ['File permissions with chmod', 'Ownership with chown', 'Users and groups', 'sudo and when to use it'],
      },
      {
        title: 'Process inspection & management',
        points: [
          'Inspecting processes with ps, top and htop',
          'Signals (kill, SIGTERM, SIGKILL)',
          'Managing services with systemd',
        ],
      },
      {
        title: 'Shell basics & scripting',
        points: [
          'Bash commands',
          'Pipes (|)',
          'Redirection (> and >>)',
          'Environment variables',
          'Basic shell scripts',
          'Cron jobs',
        ],
      },
      {
        title: 'Package managers & remote sessions',
        points: ['apt on Ubuntu/Debian', 'Working comfortably in a terminal', 'SSH sessions'],
      },
    ],
  },
  {
    slug: 'networking',
    title: 'Computer Networking & Web/Security Basics',
    weeks: 2,
    summary:
      'Understand how traffic actually reaches your app — IPs, DNS, TLS, reverse proxies — and how to lock a server down.',
    why: 'When a deployment fails or one container cannot talk to another, networking knowledge is what lets you debug it.',
    topics: [
      {
        title: 'IP addresses, ports & firewalls',
        points: ['IP addresses', 'CIDR and subnets', 'Ports', 'Firewalls', 'TCP/UDP vs. HTTP/HTTPS'],
      },
      {
        title: 'DNS resolution',
        points: ['A, AAAA and CNAME records', 'TTL', 'How domains point to servers and CDNs'],
      },
      {
        title: 'TLS, reverse proxies & load balancing',
        points: ['TLS/SSL certificates', 'Reverse proxies (Nginx)', 'Load balancers', 'Caching concepts'],
      },
      {
        title: 'SSH keys & server hardening',
        points: ['SSH keys', 'Environment secrets', 'Least-privilege access', 'Basic server hardening'],
      },
    ],
  },
  {
    slug: 'git',
    title: 'Git & Collaborative Workflows',
    weeks: 1,
    summary: 'Branch, merge and ship changes the way a team does — without leaking secrets into the repository.',
    why: 'Every pipeline starts with a commit. Clean Git habits keep releases predictable.',
    topics: [
      {
        title: 'Branching, merging & pull requests',
        points: ['Branching', 'Merging', 'Rebasing', 'Pull requests', 'Resolving merge conflicts', '.gitignore'],
      },
      {
        title: 'Protecting secrets',
        points: ['.env hygiene', 'Never committing API keys or credentials'],
      },
    ],
  },
  {
    slug: 'docker',
    title: 'Containerization (Docker)',
    weeks: 2,
    summary:
      'Package any app into a reproducible image and run multi-service stacks locally with Docker Compose.',
    why: 'Containers are the unit of delivery in modern DevOps — CI/CD and Kubernetes both build on them.',
    topics: [
      {
        title: 'Containers vs. virtualization',
        points: [
          'Virtualization vs. containers',
          'Images vs. containers',
          'Container registries (Docker Hub, GitHub Container Registry)',
        ],
      },
      {
        title: 'Writing clean Dockerfiles',
        points: [
          'Multi-stage builds for TypeScript/React/Vite/Next apps',
          'Multi-stage builds for Node/Express apps',
          'Layer caching and small images',
        ],
      },
      {
        title: 'Volumes, networks & port mapping',
        points: [
          'Volumes (persistent data)',
          'Networks (container-to-container communication)',
          'Port mapping',
          '.dockerignore',
        ],
      },
      {
        title: 'Docker Compose',
        points: ['Running multi-container stacks locally', 'A backend + frontend + database + Redis stack'],
      },
    ],
  },
  {
    slug: 'cicd',
    title: 'CI/CD (Continuous Integration & Delivery)',
    weeks: 2,
    summary:
      'Automate linting, tests, image builds and deployments with GitHub Actions — and learn to ship with zero downtime.',
    why: 'Automation removes the manual deploy step, which is where most human error happens.',
    topics: [
      {
        title: 'CI/CD concepts',
        points: ['CI vs. CD concepts', 'Build, test and deploy stages', 'Runners', 'Secrets in pipelines'],
      },
      {
        title: 'GitHub Actions pipelines',
        points: [
          'GitHub Actions (and Jenkins/GitLab CI concepts)',
          'Automated linting',
          'Type-checking',
          'Tests',
          'Docker image builds',
          'Deployments',
        ],
      },
      {
        title: 'Deployment strategies & reliability',
        points: ['Zero-downtime deployments', 'Rollbacks', 'Health checks'],
      },
    ],
  },
  {
    slug: 'cloud',
    title: 'Cloud Fundamentals (AWS)',
    weeks: 2,
    summary:
      'Get hands-on with the core AWS building blocks — IAM, EC2, S3, VPC — while keeping the bill under control.',
    why: 'Cloud skills are the baseline for most DevOps roles, and cost mistakes are expensive.',
    topics: [
      {
        title: 'Identity & Access Management (IAM)',
        points: ['Users', 'Roles', 'Policies', 'Principle of least privilege'],
      },
      {
        title: 'Core services & networking',
        points: [
          'Compute (EC2)',
          'Object storage (S3)',
          'Managed databases and caches (RDS, Atlas, ElastiCache)',
          'Basic networking (VPC, security groups, subnets)',
        ],
      },
      {
        title: 'Cost awareness',
        points: ['Billing alarms', 'Avoiding surprise bills while learning'],
      },
    ],
  },
  {
    slug: 'iac',
    title: 'Infrastructure as Code (IaC)',
    weeks: 2,
    summary:
      'Describe infrastructure in code with Terraform so environments can be created, changed and destroyed reproducibly.',
    why: 'Clicking around a console does not scale or review well; code does.',
    topics: [
      {
        title: 'Declarative vs. imperative infrastructure',
        points: ['Declarative vs. imperative approaches', 'State concepts'],
      },
      {
        title: 'Terraform basics',
        points: [
          'init, plan, apply and destroy',
          'Providers',
          'Variables and outputs',
          'Provisioning cloud resources reproducibly',
        ],
      },
      {
        title: 'Configuration management',
        points: ['Ansible concepts for configuring servers'],
      },
    ],
  },
  {
    slug: 'kubernetes',
    title: 'Container Orchestration (Kubernetes)',
    weeks: 3,
    summary: 'Learn the practical core of Kubernetes — the objects you use daily — on a local cluster.',
    why: 'Kubernetes is how containers run in production at scale: scheduling, self-healing and rolling updates.',
    topics: [
      {
        title: 'Why orchestration?',
        points: ['Why orchestration exists beyond Docker Compose'],
      },
      {
        title: 'Core objects',
        points: ['Cluster', 'Nodes', 'Pods', 'Deployments', 'Services', 'ConfigMaps', 'Secrets', 'Ingress'],
      },
      {
        title: 'Hands-on local practice',
        points: ['kind or minikube', 'Local practice before touching production clusters'],
      },
    ],
  },
  {
    slug: 'observability',
    title: 'Monitoring, Logging & Observability',
    weeks: 2,
    summary:
      'Centralize logs, chart metrics and get alerted before users notice — debug 502s, OOM kills and latency spikes.',
    why: 'You cannot fix what you cannot see. Observability closes the loop between deploying and running software.',
    topics: [
      {
        title: 'Centralized logging & debugging',
        points: [
          'Centralized application and server logs',
          'Debugging production failures (502/504, OOM kills, latency spikes)',
        ],
      },
      {
        title: 'Metrics & dashboards',
        points: ['Prometheus and Grafana concepts', 'Cloud monitoring and alerting'],
      },
    ],
  },
];
