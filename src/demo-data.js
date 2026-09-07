const clusters = [
  { id: "foundations", label: "Attention foundations", color: "#8574c9" },
  { id: "core", label: "Transformer core", color: "#d5aa65" },
  { id: "pretraining", label: "Language pretraining", color: "#5f86c8" },
  { id: "efficiency", label: "Efficient attention", color: "#4faaa4" },
  { id: "vision", label: "Vision & multimodal", color: "#bc728e" },
  { id: "position", label: "Position modelling", color: "#9d70b5" },
  { id: "alignment", label: "Scaling & alignment", color: "#bd8b51" },
  { id: "synthesis", label: "Synthesis & alternatives", color: "#718095" }
];

const rawNodes = [
  ["sutskever2014", "Sequence to Sequence Learning with Neural Networks", 2014, "Ilya Sutskever · Oriol Vinyals · Quoc V. Le", "NeurIPS", "foundations", -2, "Established the encoder–decoder sequence learning framework with deep LSTMs, while exposing the fixed-vector bottleneck.", 94, 86, 72, 18, "B"],
  ["bahdanau2015", "Neural Machine Translation by Jointly Learning to Align and Translate", 2015, "Dzmitry Bahdanau · Kyunghyun Cho · Yoshua Bengio", "ICLR", "foundations", -1, "Introduced learned soft alignment so each generated token can attend to different parts of the source sequence.", 97, 95, 88, 20, "B"],
  ["luong2015", "Effective Approaches to Attention-based Neural Machine Translation", 2015, "Minh-Thang Luong · Hieu Pham · Christopher Manning", "EMNLP", "foundations", -1, "Systematised global and local attention variants and helped turn attention into a standard NMT component.", 89, 92, 78, 14, "B"],
  ["gehring2017", "Convolutional Sequence to Sequence Learning", 2017, "Jonas Gehring · Michael Auli · David Grangier · et al.", "ICML", "foundations", -1, "Combined convolutions with multi-step attention to demonstrate that high-quality sequence modelling could be parallelised.", 82, 87, 67, 10, "B"],
  ["vaswani2017", "Attention Is All You Need", 2017, "Ashish Vaswani · Noam Shazeer · Niki Parmar · et al.", "NeurIPS", "core", 0, "Replaced recurrence and convolution with multi-head self-attention and feed-forward blocks, creating the Transformer architecture.", 100, 100, 100, 32, "B"],
  ["shaw2018", "Self-Attention with Relative Position Representations", 2018, "Peter Shaw · Jakob Uszkoreit · Ashish Vaswani", "NAACL-HLT", "position", 1, "Embedded relative distances directly into self-attention so the model can represent pairwise positional relationships.", 87, 96, 74, 16, "B"],
  ["radford2018", "Improving Language Understanding by Generative Pre-Training", 2018, "Alec Radford · Karthik Narasimhan · Tim Salimans · Ilya Sutskever", "Technical report", "pretraining", 1, "Combined generative Transformer pretraining with task-specific fine-tuning, establishing the first GPT recipe.", 92, 90, 83, 17, "B"],
  ["devlin2019", "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding", 2019, "Jacob Devlin · Ming-Wei Chang · Kenton Lee · Kristina Toutanova", "NAACL-HLT", "pretraining", 1, "Used masked language modelling to learn deep bidirectional representations and unify transfer across language understanding tasks.", 99, 94, 94, 25, "B"],
  ["dai2019", "Transformer-XL: Attentive Language Models Beyond a Fixed-Length Context", 2019, "Zihang Dai · Zhilin Yang · Yiming Yang · et al.", "ACL", "efficiency", 1, "Added segment-level recurrence and relative positions to reuse hidden states beyond a fixed context window.", 91, 94, 82, 16, "B"],
  ["yang2019", "XLNet: Generalized Autoregressive Pretraining for Language Understanding", 2019, "Zhilin Yang · Zihang Dai · Yiming Yang · et al.", "NeurIPS", "pretraining", 2, "Used permutation language modelling to combine autoregressive training with bidirectional context.", 88, 88, 70, 10, "B"],
  ["liu2019", "RoBERTa: A Robustly Optimized BERT Pretraining Approach", 2019, "Yinhan Liu · Myle Ott · Naman Goyal · et al.", "arXiv", "pretraining", 2, "Showed that more data, larger batches, dynamic masking and a revised objective substantially improve BERT training.", 94, 88, 74, 18, "B"],
  ["raffel2020", "Exploring the Limits of Transfer Learning with a Unified Text-to-Text Transformer", 2020, "Colin Raffel · Noam Shazeer · Adam Roberts · et al.", "JMLR", "pretraining", 2, "Unified diverse NLP tasks as text-to-text problems and systematically studied transfer, data and scale in T5.", 95, 92, 84, 20, "B"],
  ["brown2020", "Language Models are Few-Shot Learners", 2020, "Tom Brown · Benjamin Mann · Nick Ryder · et al.", "NeurIPS", "pretraining", 2, "Scaled an autoregressive Transformer to demonstrate strong zero-shot and few-shot task performance through in-context examples.", 99, 92, 95, 29, "B"],
  ["lewis2020", "Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks", 2020, "Patrick Lewis · Ethan Perez · Aleksandra Piktus · et al.", "NeurIPS", "pretraining", 2, "Combined a neural retriever with generation so a model can ground knowledge-intensive outputs in external documents.", 91, 82, 71, 23, "B"],
  ["kitaev2020", "Reformer: The Efficient Transformer", 2020, "Nikita Kitaev · Łukasz Kaiser · Anselm Levskaya", "ICLR", "efficiency", 2, "Reduced long-sequence compute and memory through locality-sensitive hashing attention and reversible residual layers.", 85, 91, 68, 13, "B"],
  ["wang2020", "Linformer: Self-Attention with Linear Complexity", 2020, "Sinong Wang · Belinda Li · Madian Khabsa · et al.", "arXiv", "efficiency", 2, "Projected the sequence dimension under a low-rank assumption to reduce attention complexity from quadratic to linear.", 84, 93, 66, 15, "B"],
  ["zaheer2020", "Big Bird: Transformers for Longer Sequences", 2020, "Manzil Zaheer · Guru Guruganesh · Avinava Dubey · et al.", "NeurIPS", "efficiency", 2, "Combined local, global and random sparse attention for linear scaling and stronger long-sequence performance.", 87, 92, 73, 16, "B"],
  ["choromanski2021", "Rethinking Attention with Performers", 2021, "Krzysztof Choromanski · Valerii Likhosherstov · David Dohan · et al.", "ICLR", "efficiency", 2, "Approximated softmax attention with FAVOR+ random features for linear time and memory.", 84, 92, 67, 13, "B"],
  ["carion2020", "End-to-End Object Detection with Transformers", 2020, "Nicolas Carion · Francisco Massa · Gabriel Synnaeve · et al.", "ECCV", "vision", 2, "Reframed object detection as set prediction with a Transformer and bipartite matching, removing hand-designed components.", 91, 83, 76, 20, "B"],
  ["dosovitskiy2021", "An Image is Worth 16x16 Words: Transformers for Image Recognition at Scale", 2021, "Alexey Dosovitskiy · Lucas Beyer · Alexander Kolesnikov · et al.", "ICLR", "vision", 2, "Represented images as patch tokens and showed that standard Transformer encoders can excel at visual recognition at scale.", 97, 89, 91, 28, "B"],
  ["radford2021", "Learning Transferable Visual Models From Natural Language Supervision", 2021, "Alec Radford · Jong Wook Kim · Chris Hallacy · et al.", "ICML", "vision", 3, "Used large-scale image–text contrastive learning to enable transferable and zero-shot visual recognition through language prompts.", 98, 82, 87, 30, "B"],
  ["su2021", "RoFormer: Enhanced Transformer with Rotary Position Embedding", 2021, "Jianlin Su · Yu Lu · Shengfeng Pan · et al.", "arXiv", "position", 2, "Encoded positions as rotations so attention naturally carries relative position information.", 89, 96, 79, 26, "B"],
  ["press2022", "Train Short, Test Long: Attention with Linear Biases Enables Input Length Extrapolation", 2022, "Ofir Press · Noah Smith · Mike Lewis", "ICLR", "position", 2, "Added distance-proportional linear biases to attention, enabling input-length extrapolation without explicit positional embeddings.", 82, 93, 64, 17, "B"],
  ["tay2022", "Efficient Transformers: A Survey", 2022, "Yi Tay · Mostafa Dehghani · Dara Bahri · Donald Metzler", "ACM Computing Surveys", "synthesis", 2, "Organised sparse, low-rank, kernel, recurrence and memory approaches into a common taxonomy of efficient Transformers.", 83, 90, 77, 12, "B"],
  ["ouyang2022", "Training Language Models to Follow Instructions with Human Feedback", 2022, "Long Ouyang · Jeff Wu · Xu Jiang · et al.", "NeurIPS", "alignment", 3, "Combined supervised fine-tuning, preference modelling and reinforcement learning to align language models with instructions.", 97, 78, 80, 33, "B"],
  ["wei2022", "Chain-of-Thought Prompting Elicits Reasoning in Large Language Models", 2022, "Jason Wei · Xuezhi Wang · Dale Schuurmans · et al.", "NeurIPS", "alignment", 3, "Showed that intermediate reasoning demonstrations can unlock arithmetic, commonsense and symbolic reasoning in large models.", 94, 73, 71, 35, "B"],
  ["hoffmann2022", "Training Compute-Optimal Large Language Models", 2022, "Jordan Hoffmann · Sebastian Borgeaud · Arthur Mensch · et al.", "NeurIPS", "alignment", 3, "Re-estimated the balance of parameters and training tokens under fixed compute, defining a compute-optimal scaling recipe.", 95, 84, 85, 32, "B"],
  ["dao2022", "FlashAttention: Fast and Memory-Efficient Exact Attention with IO-Awareness", 2022, "Tri Dao · Daniel Fu · Stefano Ermon · et al.", "NeurIPS", "efficiency", 3, "Reduced high-bandwidth memory traffic with tiled IO-aware kernels while preserving exact attention.", 96, 97, 92, 39, "B"],
  ["touvron2023", "LLaMA: Open and Efficient Foundation Language Models", 2023, "Hugo Touvron · Thibaut Lavril · Gautier Izacard · et al.", "arXiv", "alignment", 3, "Demonstrated that smaller models trained on more high-quality public data can be highly competitive, catalysing open foundation models.", 99, 91, 93, 45, "B"],
  ["gu2024", "Mamba: Linear-Time Sequence Modeling with Selective State Spaces", 2024, "Albert Gu · Tri Dao", "COLM", "synthesis", 3, "Introduced input-dependent selective state spaces as a linear-time alternative to attention for sequence modelling.", 94, 82, 78, 52, "B"]
];

const nodes = rawNodes.map((entry, index) => {
  const [id, title, year, authors, venue, cluster, depth, summary, influence, relevance, centrality, velocity, evidence] = entry;
  const priority = Math.round(relevance * 0.35 + influence * 0.3 + centrality * 0.2 + Math.min(velocity * 2, 100) * 0.15);
  return {
    id, title, year, authors, venue, cluster, depth, summary, evidence,
    type: title.includes("Survey") ? "survey" : "paper",
    metrics: { influence, relevance, centrality, velocity, priority },
    readingStatus: [6, 12, 19, 27].includes(index) ? "queued" : index === 4 ? "read" : "unread",
    relationToSeed: depth < 0 ? "Foundational predecessor" : depth === 0 ? "Seed paper" : depth === 1 ? "Direct descendant" : "Research descendant",
    method: summary,
    findings: [
      index === 4 ? "Self-attention can replace recurrence for high-quality sequence transduction." : `Defines a major step in the ${clusters.find((item) => item.id === cluster)?.label.toLowerCase()} branch.`,
      `Its local graph role is in the top ${Math.max(2, 100 - centrality)}% of this research landscape.`
    ],
    limitations: evidence === "B" ? "Prototype summary is based on curated abstract-level evidence; verify against the source paper before research use." : "Evidence availability is limited."
  };
});

const citationPairs = [
  ["bahdanau2015", "sutskever2014", "addresses bottleneck"],
  ["luong2015", "sutskever2014", "builds on"], ["luong2015", "bahdanau2015", "extends attention"],
  ["gehring2017", "sutskever2014", "architecture baseline"], ["gehring2017", "bahdanau2015", "attention lineage"],
  ["vaswani2017", "sutskever2014", "sequence predecessor"], ["vaswani2017", "bahdanau2015", "attention predecessor"],
  ["vaswani2017", "luong2015", "attention predecessor"], ["vaswani2017", "gehring2017", "parallel predecessor"],
  ["shaw2018", "vaswani2017", "extends position modelling"], ["radford2018", "vaswani2017", "uses Transformer"],
  ["devlin2019", "vaswani2017", "uses Transformer encoder"], ["devlin2019", "radford2018", "contrasts pretraining direction"],
  ["dai2019", "vaswani2017", "extends context length"], ["dai2019", "shaw2018", "relative position lineage"],
  ["yang2019", "vaswani2017", "uses Transformer"], ["yang2019", "devlin2019", "contrasts objective"], ["yang2019", "dai2019", "uses recurrence"],
  ["liu2019", "vaswani2017", "uses encoder"], ["liu2019", "devlin2019", "optimises training"],
  ["raffel2020", "vaswani2017", "uses Transformer"], ["raffel2020", "devlin2019", "transfer baseline"], ["raffel2020", "radford2018", "pretraining lineage"],
  ["brown2020", "vaswani2017", "uses Transformer"], ["brown2020", "radford2018", "scales GPT lineage"],
  ["lewis2020", "vaswani2017", "uses Transformer generation"], ["lewis2020", "devlin2019", "pretrained encoder lineage"],
  ["kitaev2020", "vaswani2017", "reduces attention cost"], ["kitaev2020", "dai2019", "long-context comparison"],
  ["wang2020", "vaswani2017", "approximates attention"], ["wang2020", "kitaev2020", "efficiency comparison"],
  ["zaheer2020", "vaswani2017", "sparsifies attention"], ["zaheer2020", "dai2019", "long-context comparison"], ["zaheer2020", "kitaev2020", "sparse comparison"],
  ["choromanski2021", "vaswani2017", "linearises attention"], ["choromanski2021", "wang2020", "efficiency comparison"], ["choromanski2021", "zaheer2020", "efficiency comparison"],
  ["carion2020", "vaswani2017", "applies Transformer to detection"], ["dosovitskiy2021", "vaswani2017", "applies Transformer to images"],
  ["radford2021", "vaswani2017", "uses Transformer encoder"], ["radford2021", "dosovitskiy2021", "vision Transformer lineage"],
  ["su2021", "vaswani2017", "extends position encoding"], ["su2021", "shaw2018", "relative position lineage"],
  ["press2022", "vaswani2017", "extends position encoding"], ["press2022", "dai2019", "length generalisation"],
  ["tay2022", "vaswani2017", "survey origin"], ["tay2022", "kitaev2020", "survey covers"], ["tay2022", "wang2020", "survey covers"],
  ["ouyang2022", "brown2020", "aligns language model"], ["ouyang2022", "radford2018", "GPT lineage"],
  ["wei2022", "brown2020", "uses large language model"], ["hoffmann2022", "brown2020", "revises scaling assumptions"],
  ["dao2022", "vaswani2017", "optimises exact attention"], ["dao2022", "choromanski2021", "efficiency comparison"],
  ["touvron2023", "vaswani2017", "uses Transformer"], ["touvron2023", "brown2020", "language model lineage"],
  ["touvron2023", "hoffmann2022", "compute-optimal training"], ["touvron2023", "su2021", "uses rotary positions"],
  ["gu2024", "vaswani2017", "alternative to attention"], ["gu2024", "dao2022", "hardware-aware comparison"]
];

const semanticPairs = [
  ["bahdanau2015", "luong2015", .96, "method similarity"], ["gehring2017", "vaswani2017", .84, "parallel architectures"],
  ["shaw2018", "su2021", .93, "position encoding"], ["shaw2018", "press2022", .90, "position encoding"],
  ["radford2018", "devlin2019", .87, "pretraining paradigm"], ["devlin2019", "liu2019", .98, "model family"],
  ["devlin2019", "raffel2020", .88, "transfer learning"], ["raffel2020", "brown2020", .84, "large-scale pretraining"],
  ["kitaev2020", "wang2020", .91, "efficient attention"], ["wang2020", "choromanski2021", .93, "linear attention"],
  ["dai2019", "zaheer2020", .84, "long context"], ["carion2020", "dosovitskiy2021", .87, "vision Transformer"],
  ["dosovitskiy2021", "radford2021", .94, "vision pretraining"], ["brown2020", "ouyang2022", .92, "LLM alignment"],
  ["brown2020", "hoffmann2022", .88, "scaling"], ["hoffmann2022", "touvron2023", .93, "compute-optimal scaling"],
  ["ouyang2022", "wei2022", .82, "LLM behaviour"], ["gu2024", "dao2022", .72, "hardware-aware sequence models"]
];

const citationEdges = citationPairs.map(([source, target, intent], index) => ({
  id: `citation-${index}`, source, target, type: "citation", directed: true, intent,
  confidence: .94, provenance: "curated demo · verify against source"
}));

const semanticEdges = semanticPairs.map(([source, target, weight, intent], index) => ({
  id: `semantic-${index}`, source, target, type: "semantic", directed: false, intent, weight,
  confidence: .72, provenance: "curated semantic relation"
}));

export const demoPackage = {
  schemaVersion: "1.0.0",
  manifest: {
    id: "transformer-landscape-demo-v1",
    title: "Attention lineage",
    seedIds: ["vaswani2017"],
    generatedAt: "2026-07-17T00:00:00Z",
    provider: "curated-demo",
    demoMode: true,
    edgeDirection: "source-cites-target",
    traversal: { direction: "both", depth: 3, nodeBudget: 250, strategy: "balanced" },
    coverage: { resolved: 94, unresolvedReferences: 7, filtered: 13 }
  },
  clusters,
  nodes,
  edges: [...citationEdges, ...semanticEdges]
};

export { clusters };
