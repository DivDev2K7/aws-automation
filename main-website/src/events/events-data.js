// The six events as published on awsvit.in
// (source: AWS-Student-Builder-Group-VIT/AWS_official, src/components/EventTimeline.jsx).
// Wording is kept from the site; only the "POC | Speaker | Venue" line is split into fields.
export const events=[
 {day:'15th June',series:'AWS 101',title:'The Architecture SandBox',time:'6:00pm – 8:00pm',accent:'#ff9900',
  people:[['POC','Pihu Gupta'],['Speaker','Dr. Kakelli Anil Kumar'],['Venue','Google Meet']],
  points:['Bridge the gap between software development and cloud computing.','Virtualization under the hood — hypervisors & bare-metal server partitioning.','Networking essentials: routers, switches, subnets, gateways.','Live traffic-routing & firewall rule enforcement simulation demo.'],
  format:{label:'Cloud Combat 1.0 — Live Quiz',rounds:['R1: Basic — 5 qns · 5 pts each','R2: Intermediate — 5 qns · 10 pts each','R3: Advanced — 3 qns · 15 pts each']}},
 {day:'17th June',series:'AWS 102',title:'Cloud Genesis',time:'6:00pm – 8:00pm',accent:'#b99aff',
  people:[['POC','Jaanya Bagdi'],['Speaker','Mr Chandra Mohan B'],['Venue','Google Meet']],
  points:['Foundational cloud computing concepts & digital infrastructure.','Role of cloud platforms in enabling scalable digital services.','Insights into AWS services, industry applications & emerging trends.','Establish a strong base for cloud & distributed systems learning.'],
  format:{label:'Cloud Combat 2.0 — Live Quiz',rounds:['R1: Basic — 5 qns · 5 pts each','R2: Intermediate — 5 qns · 10 pts each','R3: Advanced — 3 qns · 15 pts each']}},
 {day:'18th June',series:'AWS 103',title:'The AI Cloud Stack',time:'6:00pm – 9:00pm',accent:'#8ee0cf',
  people:[['POC','Abhishek Kumar'],['Hosts','Abhishek & Jaanya'],['Venue','Google Meet']],
  points:['Leverage AWS to build, deploy & scale AI-powered applications.','Core ML workflows, model deployment & real-world AI architecture.'],
  format:{label:'Two segments',rounds:['Segment 1: ML on AWS — SageMaker, EC2, Fake News Detection showcase.','Segment 2: Gen AI on AWS — LLMs, Prompt Engineering, Live Demo.']}},
 {day:'19th June',series:'AWS 104',title:'Data Nexus',time:'6:00pm – 8:00pm',accent:'#ff7a59',
  people:[['POC','Arshi Saxena'],['Host','Vidhi Jain'],['Venue','Google Meet']],
  points:['Fundamentals of modern database systems for cloud-based apps.','Relational vs. non-relational databases & storage paradigms.','Managed DB services — simplified deployment, scaling & ops.','Cloud-native data management & integration workflows.'],
  format:{label:'Cloud Combat 3.0 — Case Study Activity',rounds:[]}},
 {day:'28th Aug',series:'AWS Workshop',title:'Cloud Foundations Bootcamp',time:'Workshop',accent:'#f3d27a',
  people:[['POC','Abhishek Kumar & Nivida'],['Speaker','Mr. Vignesh Devan'],['Venue','Kamaraj Auditorium']],
  points:['Core computing fundamentals, internet & server architectures, and scalable cloud deployments.','Service models (IaaS, PaaS, SaaS), AWS global infra, pricing models & Management Console.','Generative AI & cloud bridge: LLMs, Amazon Bedrock, SageMaker, Amazon Q & Autonomous AI Agents.','Live AWS Console lab: Launching EC2 instances, creating S3 buckets, IAM roles & security policies.'],
  format:{label:'Hands-on Console Labs & Topics',rounds:['EC2 & S3 Deployment','IAM Security & Roles','Bedrock, SageMaker & Q']}},
 {day:'12th & 13th Sept',series:'HackQuest',title:'AWS Mystery Box Hackathon',time:'24-Hour Hackathon · In Assoc. with HDFC Bank',accent:'#ff9900',
  people:[['POC','Aesha Singh'],['Judge','Mr. Ranjithkumar S'],['Venue','Sarojini Naidu Auditorium']],
  points:['Teams of 2-4 tackle unique Mystery Box problem statements with Cloud Architecture builds.','Organised by AWS SBG VIT with HDFC Bank.','Prizes for top 3 teams and special recognition for Best UI/UX.'],
  format:{label:'3-Round Hackathon Structure',rounds:['R1: Ideation — problem statement breakdown & tech panel review','R2: Development — Point Shop of 14 mini-games & 30-min Chaos Card twist','R3: Final Build — live deployment demo & pitch to the judging panel']}},
]
