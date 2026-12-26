// Stand-in question bank until questions are stored in the database. Marks follow the club's Cloud Combat rounds.
const MARKS = { easy: 5, medium: 10, hard: 15 }

const SAMPLES = {
  'Cloud basics': [
    ['easy', 'What does "pay as you go" pricing mean?', ['You pay a fixed yearly fee', 'You pay only for what you use', 'You pay once and own the servers', 'You pay after five years'], 1],
    ['easy', 'What is cloud computing?', ['On-demand IT resources over the internet', 'A type of weather forecast', 'A computer with no storage', 'A private cable network'], 0],
    ['easy', 'What does SaaS stand for?', ['Storage as a System', 'Server as a Source', 'Software as a Service', 'Security and a Server'], 2],
    ['easy', 'What is an AWS Region?', ['One server rack', 'A billing plan', 'A type of user account', 'A geographic area with several Availability Zones'], 3],
    ['medium', 'What is an Availability Zone?', ['A country where AWS is sold', 'One or more separate data centres within a Region', 'A free trial period', 'A backup of your account'], 1],
    ['medium', 'You run a website on an EC2 instance. Who updates its operating system?', ['AWS', 'The internet provider', 'You, the customer', 'Nobody, it never needs updates'], 2],
    ['medium', 'Which task is always the job of AWS under the shared responsibility model?', ['Physical security of data centres', 'Choosing your passwords', 'Encrypting your files before upload', 'Setting your IAM permissions'], 0],
    ['medium', 'What is adding and removing resources automatically to match demand called?', ['Latency', 'Durability', 'Migration', 'Elasticity'], 3],
    ['hard', 'Which Well-Architected pillar focuses on recovering from failures?', ['Cost optimization', 'Reliability', 'Sustainability', 'Performance efficiency'], 1],
    ['hard', 'What is moving an application to the cloud without changing it called?', ['Refactoring', 'Retiring', 'Rehosting', 'Repurchasing'], 2],
    ['hard', 'Which tool estimates the cost of a solution before you build it?', ['AWS Pricing Calculator', 'AWS Cost Explorer', 'AWS Budgets', 'AWS CloudTrail'], 0],
  ],
  Compute: [
    ['easy', 'Which service provides virtual servers?', ['Amazon S3', 'Amazon Route 53', 'Amazon EC2', 'AWS IAM'], 2],
    ['easy', 'What does EC2 stand for?', ['Elastic Compute Cloud', 'Electronic Cloud Computer', 'Extra Compute Capacity', 'Easy Cloud Console'], 0],
    ['easy', 'Which service runs your code without you managing servers?', ['Amazon EBS', 'AWS Lambda', 'Amazon VPC', 'Amazon RDS'], 1],
    ['easy', 'What is an Amazon Machine Image (AMI)?', ['A photo of a data centre', 'A monthly bill', 'A login password', 'A template for launching an EC2 instance'], 3],
    ['medium', 'Which service adds or removes EC2 instances to match demand?', ['Amazon EC2 Auto Scaling', 'AWS Artifact', 'Amazon EBS', 'AWS IAM'], 0],
    ['medium', 'Which service spreads incoming traffic across several EC2 instances?', ['Amazon S3', 'AWS CloudTrail', 'Elastic Load Balancing', 'AWS Budgets'], 2],
    ['medium', 'What does AWS Fargate manage for you?', ['Your application code', 'The servers that run your containers', 'Your domain names', 'Your team accounts'], 1],
    ['medium', 'Which of these can start a Lambda function?', ['Changing your billing address', 'Printing a document', 'Closing your laptop', 'A file being uploaded to Amazon S3'], 3],
    ['hard', 'Which EC2 option is usually cheapest for a batch job that can be interrupted?', ['On-Demand Instances', 'Spot Instances', 'Dedicated Hosts', 'On-Demand Capacity Reservations'], 1],
    ['hard', 'What is a Lambda cold start?', ['A function that fails every time', 'A server kept in a cold room', 'A function with no permissions', 'The extra delay while a new environment is prepared'], 3],
    ['hard', 'What can you use to run a script when an EC2 instance first launches?', ['User data', 'A security group', 'An Elastic IP address', 'A placement group'], 0],
  ],
  Storage: [
    ['easy', 'Which service stores files as objects?', ['Amazon EC2', 'Amazon S3', 'AWS Lambda', 'Amazon VPC'], 1],
    ['easy', 'What is an S3 bucket?', ['A virtual server', 'A firewall rule', 'A programming language', 'A container for objects'], 3],
    ['easy', 'Which service provides disk volumes for EC2 instances?', ['Amazon EBS', 'Amazon Route 53', 'Amazon CloudFront', 'AWS IAM'], 0],
    ['easy', 'Which service runs managed relational databases?', ['Amazon S3', 'AWS Lambda', 'Amazon RDS', 'Amazon EBS'], 2],
    ['medium', 'Which feature keeps older copies when an S3 object is overwritten?', ['S3 Transfer Acceleration', 'S3 static website hosting', 'S3 Versioning', 'S3 Requester Pays'], 2],
    ['medium', 'Which service is a NoSQL key-value database?', ['Amazon DynamoDB', 'Amazon RDS', 'Amazon EBS', 'Amazon EFS'], 0],
    ['medium', 'Which service gives many Linux instances one shared file system?', ['Amazon Route 53', 'AWS CloudTrail', 'Amazon DynamoDB', 'Amazon EFS'], 3],
    ['medium', 'What can an S3 Lifecycle rule do?', ['Write your code', 'Move objects to cheaper storage after a set time', 'Create IAM users', 'Speed up your internet'], 1],
    ['hard', 'Which S3 storage class suits data with unknown or changing access patterns?', ['S3 Intelligent-Tiering', 'S3 Glacier Deep Archive', 'S3 One Zone-Infrequent Access', 'S3 Glacier Flexible Retrieval'], 0],
    ['hard', 'What is the main purpose of an RDS Multi-AZ deployment?', ['Lower cost', 'Faster typing', 'High availability', 'Free backups for life'], 2],
    ['hard', 'How can you share one private S3 object for a limited time?', ['Make the bucket public', 'Use a presigned URL', 'Share your root password', 'Turn off encryption'], 1],
  ],
  'Networking and security': [
    ['easy', 'What does VPC stand for?', ['Virtual Private Cloud', 'Very Private Computer', 'Virtual Public Connection', 'Verified Private Code'], 0],
    ['easy', 'What does IAM control?', ['The speed of your website', 'The colour of the console', 'Who can access which AWS resources', 'The size of your files'], 2],
    ['easy', 'Which AWS service provides DNS?', ['Amazon S3', 'Amazon EBS', 'AWS Lambda', 'Amazon Route 53'], 3],
    ['easy', 'What does multi-factor authentication add to a login?', ['A longer username', 'A second proof of identity', 'A faster connection', 'A new email address'], 1],
    ['medium', 'What does a security group control?', ['Monthly spending', 'Password length', 'Database backups', 'Traffic to and from a resource such as an EC2 instance'], 3],
    ['medium', 'Which service caches content close to your users?', ['AWS IAM', 'Amazon CloudFront', 'Amazon RDS', 'Amazon EBS'], 1],
    ['medium', 'What makes a subnet public?', ['A route to an internet gateway', 'A public S3 bucket', 'A strong password', 'A large EC2 instance'], 0],
    ['medium', 'What is the best way to let an EC2 instance read from S3?', ['Save your password in the code', 'Make every bucket public', 'Attach an IAM role', 'Use the root account'], 2],
    ['hard', 'Which one is stateless, so return traffic needs its own rule?', ['Security group', 'Network ACL', 'IAM role', 'Elastic IP address'], 1],
    ['hard', 'What lets private instances start connections to the internet but blocks connections started from outside?', ['An internet gateway alone', 'A public IP address', 'An S3 bucket', 'A NAT gateway'], 3],
    ['hard', 'One IAM policy allows an action and another explicitly denies it. What happens?', ['The action is denied', 'The action is allowed', 'The newer policy wins', 'AWS asks the user'], 0],
  ],
}

export const SAMPLE_QUESTIONS = Object.entries(SAMPLES).flatMap(([topic, rows]) =>
  rows.map(([difficulty, text, options, answer], i) => ({
    id: `${topic}-${i + 1}`,
    topic,
    difficulty,
    text,
    options,
    answer,
    marks: MARKS[difficulty],
  }))
)
