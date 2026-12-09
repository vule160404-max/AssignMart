import { describe, expect, it } from "vitest";
import {
  analyzeDocumentAiV3,
  buildQuotedWordMask,
  isSentenceQuoted,
  splitSentenceWordRangesV3,
} from "@/modules/plagiarism/ai-detector-v3";
import {
  createNeuralScorerFromPipeline,
  NEURAL_AI_MODEL_ID,
  type TextClassificationPipelineLike,
} from "@/modules/plagiarism/browser-neural-ai";
import { runBrowserOpenSourceAndAiScan } from "@/modules/plagiarism/browser-plagiarism-engine";
import {
  isPrivateOrReservedIp,
  runDeepSourcesSearch,
  validatePublicUrlForSsrf,
} from "@/modules/plagiarism/deep-sources.service";
import {
  extractTurnitinGradeQueries,
  mergeCandidateDocsV3,
  scoreDocumentSimilarityV3,
  type CandidateDocV3,
} from "@/modules/plagiarism/similarity-matcher-v3";
import type { RichDocBlock } from "@/modules/plagiarism/turnitin-pdf-builder";

function textToBlocks(text: string): RichDocBlock[] {
  return text
    .trim()
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p, idx) => ({
      block_idx: idx,
      kind: "p" as const,
      text: p,
      words: p.split(/\s+/).filter(Boolean),
    }));
}

// ============================================================================
// PILLAR B CORPUS: 84 LABELED AI vs HUMAN DOCUMENTS (EN + VI)
// ============================================================================

interface LabeledAiSample {
  id: string;
  label: "ai" | "human";
  category:
    | "en_ai_standard"
    | "en_ai_stealth"
    | "en_ai_paraphrased"
    | "vi_ai_standard"
    | "vi_ai_stealth"
    | "en_human_empirical"
    | "en_human_student"
    | "vi_human_empirical"
    | "vi_human_student";
  text: string;
}

const AI_BENCHMARK_SAMPLES: LabeledAiSample[] = [
  // ---- 10 EN STANDARD LLM ESSAYS ----
  {
    id: "en_ai_std_01",
    label: "ai",
    category: "en_ai_standard",
    text: `In today's rapidly evolving global marketplace, strategic management plays a pivotal role in enabling organizations to achieve sustainable competitive advantage. Furthermore, modern frameworks underscore that enterprises must leverage comprehensive digital capabilities to foster long-term innovation. Consequently, executive leaders facilitate seamless cross-functional collaboration across international supply chains, ensuring robust operational resilience.`,
  },
  {
    id: "en_ai_std_02",
    label: "ai",
    category: "en_ai_standard",
    text: `Artificial intelligence serves as a transformative catalyst across modern healthcare delivery systems. Moreover, predictive machine learning algorithms empower clinicians to optimize diagnostic accuracy while streamlining administrative workflows. Notably, it is essential to note that ethical governance mechanisms play a crucial role in safeguarding patient privacy and fostering institutional trust in an increasingly interconnected landscape.`,
  },
  {
    id: "en_ai_std_03",
    label: "ai",
    category: "en_ai_standard",
    text: `Addressing global climate change requires a holistic approach that integrates renewable energy infrastructure with progressive regulatory frameworks. Additionally, international cooperation plays a vital role in accelerating decarbonization initiatives across industrial sectors. Ultimately, in conclusion, fostering sustainable economic transitions unlocks unprecedented opportunities for resilient green growth and environmental stewardship.`,
  },
  {
    id: "en_ai_std_04",
    label: "ai",
    category: "en_ai_standard",
    text: `In contemporary higher education, digital learning platforms have reshaped pedagogical methodologies and student engagement. Furthermore, adaptive learning technologies enable educators to cultivate personalized instruction tailored to diverse cognitive needs. Consequently, educational institutions must adopt comprehensive strategic initiatives that bridge digital divides and elevate academic excellence worldwide.`,
  },
  {
    id: "en_ai_std_05",
    label: "ai",
    category: "en_ai_standard",
    text: `Cybersecurity resilience stands as a cornerstone of enterprise risk management in the twenty-first century. Moreover, organizations must leverage proactive threat intelligence frameworks to mitigate multifaceted vulnerabilities across cloud ecosystems. It is worth noting that fostering a vibrant culture of security awareness empowers employees to act as the first line of defense against sophisticated cyber adversaries.`,
  },
  {
    id: "en_ai_std_06",
    label: "ai",
    category: "en_ai_standard",
    text: `Supply chain transparency has emerged as a paramount priority for multinational corporations navigating geopolitical uncertainty. Additionally, blockchain architectures facilitate seamless traceability from raw material sourcing to final consumer delivery. Consequently, integrating actionable insights with ethical procurement standards bolsters brand equity and strengthens long-term stakeholder engagement.`,
  },
  {
    id: "en_ai_std_07",
    label: "ai",
    category: "en_ai_standard",
    text: `Corporate social responsibility plays an essential role in shaping modern consumer perceptions and institutional legitimacy. Furthermore, enterprises that align environmental sustainability goals with core financial strategies consistently cultivate enduring customer loyalty. In summary, adopting a multifaceted sustainability roadmap serves as a testament to forward-thinking corporate governance and responsible leadership.`,
  },
  {
    id: "en_ai_std_08",
    label: "ai",
    category: "en_ai_standard",
    text: `Urban mobility systems are undergoing a profound paradigm shift driven by electrification and autonomous navigation technologies. Moreover, municipal policymakers must delve into the intricate complexities of public transit equity and infrastructure modernization. Ultimately, collaborative partnerships between public agencies and innovative technology providers pave the way for livable, low-emission smart cities.`,
  },
  {
    id: "en_ai_std_09",
    label: "ai",
    category: "en_ai_standard",
    text: `Financial inclusion serves as a powerful catalyst for poverty alleviation and macroeconomic stability across emerging economies. Additionally, mobile banking platforms seamlessly integrate underserved populations into formal credit and savings ecosystems. Crucially, robust regulatory oversight ensures consumer protection while fostering continuous innovation within the rapidly evolving fintech landscape.`,
  },
  {
    id: "en_ai_std_10",
    label: "ai",
    category: "en_ai_standard",
    text: `Remote work models have fundamentally redefined organizational culture, employee well-being, and talent acquisition strategies. Furthermore, forward-looking leaders must foster psychological safety and transparent communication across geographically distributed teams. Consequently, balancing operational flexibility with clear performance alignment strengthens organizational agility and sustains long-term workforce productivity.`,
  },

  // ---- 10 EN ZERO-BUZZWORD STEALTH LLM ESSAYS (NO cliché AI words!) ----
  {
    id: "en_ai_stl_01",
    label: "ai",
    category: "en_ai_stealth",
    text: `Modern agricultural systems depend on efficient irrigation management to sustain crop productivity under shifting weather patterns. Precision soil monitoring technologies allow farmers to regulate moisture levels while reducing unnecessary water consumption. Coordinated regional distribution networks strengthen food availability and stabilize rural livelihoods during extended drought cycles. Long-term investment in drought-tolerant seed varieties protects farming communities against recurring seasonal volatility.`,
  },
  {
    id: "en_ai_stl_02",
    label: "ai",
    category: "en_ai_stealth",
    text: `Public transportation networks reduce urban traffic congestion by shifting daily commuters away from private passenger vehicles. Reliable scheduling systems improve passenger satisfaction and encourage consistent ridership across metropolitan corridors. Integrated fare structures simplify transfers between buses and rail lines, supporting equitable mobility for lower-income households. Dedicated transit lanes maintain predictable travel speeds throughout peak commuting periods.`,
  },
  {
    id: "en_ai_stl_03",
    label: "ai",
    category: "en_ai_stealth",
    text: `Effective inventory management balances storage expenses against the operational disruption of unexpected product shortages. Automated demand forecasting tools help retail managers adjust replenishment schedules before seasonal sales spikes occur. Transparent communication with upstream manufacturers improves delivery reliability and reduces excess warehouse accumulation. Structured performance tracking supports consistent order fulfillment across regional distribution facilities.`,
  },
  {
    id: "en_ai_stl_04",
    label: "ai",
    category: "en_ai_stealth",
    text: `Preventive healthcare programs lower hospital admission rates by detecting chronic medical conditions during early stages. Regular community screening initiatives improve treatment effectiveness and reduce long-term expenditure for national insurance systems. Accessible nutrition education supports healthier lifestyle decisions among working families across urban neighborhoods. Coordinated clinic referrals ensure timely follow-up care for patients with elevated cardiovascular risk.`,
  },
  {
    id: "en_ai_stl_05",
    label: "ai",
    category: "en_ai_stealth",
    text: `Renewable electricity storage enables power grids to balance intermittent solar generation with evening residential demand. Large-scale battery installations stabilize transmission frequency and reduce reliance on backup fossil fuel generators. Clear regulatory incentives encourage utility companies to modernize aging regional distribution substations. Diversified generation portfolios strengthen national energy security and moderate wholesale electricity price fluctuations.`,
  },
  {
    id: "en_ai_stl_06",
    label: "ai",
    category: "en_ai_stealth",
    text: `Early childhood literacy programs strengthen cognitive development and prepare young learners for primary school instruction. Structured reading sessions build vocabulary retention while encouraging sustained attention during classroom activities. Active parental involvement reinforces foundational comprehension skills outside formal school hours. Consistent teacher training ensures equitable instructional quality across underfunded public school districts.`,
  },
  {
    id: "en_ai_stl_07",
    label: "ai",
    category: "en_ai_stealth",
    text: `Commercial aviation operators prioritize preventive maintenance schedules to ensure passenger safety and minimize flight cancellations. Sensor telemetry systems detect component fatigue early, allowing engineering crews to replace worn assemblies before failure occurs. Standardized inspection procedures enhance regulatory compliance and preserve long-term fleet reliability across international routes. Efficient spare-parts logistics reduce aircraft turnaround durations at major hub airports.`,
  },
  {
    id: "en_ai_stl_08",
    label: "ai",
    category: "en_ai_stealth",
    text: `Coastal wetland restoration protects shoreline communities from storm surges while preserving essential marine breeding habitats. Natural vegetation barriers absorb wave energy and reduce gradual coastal erosion along vulnerable estuaries. Collaborative watershed planning aligns municipal land zoning with long-term flood mitigation objectives. Sustained conservation funding maintains ecological stability and supports local artisanal fisheries.`,
  },
  {
    id: "en_ai_stl_09",
    label: "ai",
    category: "en_ai_stealth",
    text: `Central bank interest rate adjustments influence household borrowing behavior and corporate capital investment decisions. Transparent policy communication anchors market inflation expectations and limits abrupt financial asset repricing. Sound banking supervision protects depositor confidence and reduces systemic solvency threats during economic contractions. Balanced fiscal coordination supports stable employment growth across domestic manufacturing industries.`,
  },
  {
    id: "en_ai_stl_10",
    label: "ai",
    category: "en_ai_stealth",
    text: `Industrial recycling networks recover valuable metals from discarded electronics and reduce pressure on primary mining extraction. Standardized product disassembly guidelines simplify material separation and improve recovery purity at processing facilities. Extended producer responsibility policies motivate electronics manufacturers to design modular hardware with longer functional lifespans. Reliable secondary raw-material markets reinforce circular production models across global technology industries.`,
  },

  // ---- 6 EN PARAPHRASED / HUMANIZED AI ESSAYS (ai_revised cues) ----
  {
    id: "en_ai_para_01",
    label: "ai",
    category: "en_ai_paraphrased",
    text: `The aforementioned economic shifts necessitate that contemporary enterprises utilize automated forecasting architectures to ameliorate inventory volatility. Subsequently, managerial teams endeavor to augment operational continuity by virtue of coordinated supplier oversight. Pertaining to fiscal governance, transparent auditing procedures exemplify indispensable safeguards that substantiate organizational accountability.`,
  },
  {
    id: "en_ai_para_02",
    label: "ai",
    category: "en_ai_paraphrased",
    text: `In light of accelerating urbanization, municipal planners commence structured interventions whereby public transit systems ameliorate commuter congestion. With respect to environmental preservation, electric fleet deployment renders it feasible to mitigate particulate emissions substantially. Consequently, integrated policy frameworks perpetuate sustainable mobility across metropolitan corridors.`,
  },
  {
    id: "en_ai_para_03",
    label: "ai",
    category: "en_ai_paraphrased",
    text: `Contemporary pedagogical discourse exemplifies how digital platforms encompass interactive curricula that augment learner retention. In accordance with institutional accreditation benchmarks, faculty members utilize formative assessment tools to ascertain comprehension gaps promptly. Thereafter, targeted coaching endeavors to corroborate equitable educational attainment.`,
  },
  {
    id: "en_ai_para_04",
    label: "ai",
    category: "en_ai_paraphrased",
    text: `Pertaining to clinical diagnostics, algorithmic imaging utilities predominantly garner favorable accuracy metrics across radiological screenings. Nevertheless, bioethical committees endeavor to elucidate algorithmic opacity whereby diagnostic accountability remains unambiguous. Insofar as patient autonomy is concerned, informed consent protocols remain ubiquitous and indispensable.`,
  },
  {
    id: "en_ai_para_05",
    label: "ai",
    category: "en_ai_paraphrased",
    text: `The aforementioned cybersecurity vulnerabilities necessitate that financial institutions commence multi-layered authentication protocols to ameliorate fraud exposure. By virtue of continuous anomaly monitoring, compliance departments ascertain unauthorized transfers before systemic contagion manifests. Subsequently, periodic tabletop drills bolster institutional readiness.`,
  },
  {
    id: "en_ai_para_06",
    label: "ai",
    category: "en_ai_paraphrased",
    text: `With respect to maritime logistics, predictive routing utilities enable shipping consortia to mitigate port delays and augment fuel economy. In light of climatic disruptions, diversified terminal scheduling exemplifies prudent contingency planning. Consequently, transparent cargo telemetry substantiates contractual reliability among global trading partners.`,
  },

  // ---- 8 VI STANDARD LLM ESSAYS ----
  {
    id: "vi_ai_std_01",
    label: "ai",
    category: "vi_ai_standard",
    text: `Trong bối cảnh hội nhập kinh tế quốc tế sâu rộng hiện nay, chuyển đổi số đóng vai trò quan trọng giúp doanh nghiệp nâng cao hiệu quả vận hành và xây dựng lợi thế cạnh tranh bền vững. Nhìn chung, việc ứng dụng công nghệ hiện đại không chỉ giảm thiểu chi phí giao dịch mà còn góp phần tối ưu hóa trải nghiệm khách hàng một cách toàn diện. Tóm lại, doanh nghiệp cần triển khai các giải pháp đồng bộ nhằm thúc đẩy sự phát triển ổn định trong dài hạn.`,
  },
  {
    id: "vi_ai_std_02",
    label: "ai",
    category: "vi_ai_standard",
    text: `Bên cạnh đó, giáo dục đại học trong kỷ nguyên số đang đóng vai trò then chốt trong việc phát triển nguồn nhân lực chất lượng cao. Không thể phủ nhận rằng việc ứng dụng trí tuệ nhân tạo vào giảng dạy không chỉ nâng cao chất lượng đào tạo mà còn mở rộng cơ hội tiếp cận tri thức một cách hiệu quả. Ngoài ra, sự phối hợp đồng bộ giữa nhà trường và doanh nghiệp sẽ mang lại giá trị thiết thực cho sinh viên.`,
  },
  {
    id: "vi_ai_std_03",
    label: "ai",
    category: "vi_ai_standard",
    text: `Trong bối cảnh biến đổi khí hậu ngày càng diễn biến phức tạp, phát triển nông nghiệp xanh trở thành xu hướng tất yếu đối với nền kinh tế Việt Nam. Hơn nữa, việc áp dụng công nghệ cao giúp tối ưu hóa năng suất lao động và giảm thiểu tác động tiêu cực tới môi trường sinh thái. Kết luận lại, đầu tư vào chuỗi giá trị bền vững chính là chìa khóa nâng cao vị thế cạnh tranh của nông sản Việt trên thị trường quốc tế.`,
  },
  {
    id: "vi_ai_std_04",
    label: "ai",
    category: "vi_ai_standard",
    text: `Nhìn chung, tài sản thương hiệu đóng vai trò quan trọng trong việc định hình niềm tin của người tiêu dùng trước áp lực cạnh tranh gay gắt. Mặt khác, chiến lược tiếp thị đa kênh không chỉ cải thiện trải nghiệm khách hàng mà còn góp phần củng cố lòng trung thành về lâu dài. Do đó, các nhà quản trị cần xây dựng chiến lược truyền thông minh bạch gắn liền với trách nhiệm xã hội nhằm tạo ra giá trị bền vững.`,
  },
  {
    id: "vi_ai_std_05",
    label: "ai",
    category: "vi_ai_standard",
    text: `Không thể phủ nhận rằng quản trị rủi ro tài chính là yếu tố cốt lõi đảm bảo khả năng thanh khoản của doanh nghiệp khi thị trường biến động. Bên cạnh đó, hệ thống kiểm soát nội bộ minh bạch góp phần hạn chế sai sót vận hành và bảo vệ quyền lợi cổ đông một cách toàn diện. Tóm lại, kỷ luật tài chính thận trọng chính là nền tảng thúc đẩy sự phát triển bền vững của tổ chức.`,
  },
  {
    id: "vi_ai_std_06",
    label: "ai",
    category: "vi_ai_standard",
    text: `Trong bối cảnh hiện nay, du lịch sinh thái đóng vai trò quan trọng trong việc thúc đẩy tăng trưởng kinh tế địa phương gắn với bảo tồn tài nguyên thiên nhiên. Ngoài ra, nâng cao chất lượng dịch vụ lưu trú và hạ tầng giao thông giúp cải thiện trải nghiệm khách hàng một cách hiệu quả. Hơn nữa, sự phối hợp đồng bộ giữa chính quyền và cộng đồng địa phương sẽ mang lại giá trị lâu dài.`,
  },
  {
    id: "vi_ai_std_07",
    label: "ai",
    category: "vi_ai_standard",
    text: `Chuyển đổi số trong ngành y tế đang trở thành động lực quan trọng giúp nâng cao chất lượng khám chữa bệnh cho người dân. Bên cạnh đó, hồ sơ bệnh án điện tử không chỉ tối ưu hóa quy trình vận hành bệnh viện mà còn góp phần giảm thiểu sai sót chuyên môn. Tóm lại, đầu tư đồng bộ vào hạ tầng công nghệ thông tin là chìa khóa xây dựng hệ thống y tế thông minh và bền vững.`,
  },
  {
    id: "vi_ai_std_08",
    label: "ai",
    category: "vi_ai_standard",
    text: `Quản trị chuỗi cung ứng xanh đóng vai trò thiết yếu giúp doanh nghiệp sản xuất đáp ứng các tiêu chuẩn môi trường khắt khe từ đối tác chiến lược. Mặt khác, tối ưu hóa logistics và năng lượng tái tạo góp phần tiết giảm chi phí vận hành trong dài hạn. Kết luận lại, doanh nghiệp cần chủ động đổi mới quy trình nhằm nâng cao năng lực cạnh tranh và phát triển bền vững.`,
  },

  // ---- 8 VI ZERO-BUZZWORD STEALTH LLM & BULLET LISTS ----
  {
    id: "vi_ai_stl_01",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Chuyển đổi số tạo động lực đổi mới quy trình vận hành cho doanh nghiệp thương mại hiện đại. Hệ thống phân tích dữ liệu lớn hỗ trợ nhà quản trị nhận diện hành vi tiêu dùng chính xác hơn. Doanh nghiệp ứng dụng nền tảng đám mây cải thiện tốc độ phối hợp giữa các bộ phận nội bộ. Chiến lược đào tạo nhân sự định kỳ nâng cao năng lực thích ứng công nghệ mới của tổ chức.`,
  },
  {
    id: "vi_ai_stl_02",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Phát triển bền vững gắn liền trách nhiệm môi trường định hình hình ảnh thương hiệu trước người tiêu dùng trẻ. Doanh nghiệp đầu tư chuỗi cung ứng minh bạch tăng cường niềm tin lâu dài từ các đối tác chiến lược. Hoạt động quản trị rủi ro tài chính đảm bảo khả năng thanh khoản ổn định khi thị trường biến động. Mô hình kinh doanh linh hoạt mở rộng cơ hội tiếp cận khách hàng tiềm năng tại các khu vực mới.`,
  },
  {
    id: "vi_ai_stl_03",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Hệ thống tự động hóa cải thiện hiệu suất vận hành tại các nhà máy sản xuất công nghiệp quy mô lớn. Quy trình kiểm soát chất lượng hiện đại giảm thiểu sai sót thủ công và nâng cao chất lượng sản phẩm đầu ra. Chiến lược quản trị nguồn lực hợp lý tối ưu quy trình phân phối hàng hóa tới thị trường mục tiêu. Doanh nghiệp xây dựng văn hóa học tập củng cố năng lực cạnh tranh và hiệu quả hoạt động lâu dài.`,
  },
  {
    id: "vi_ai_stl_04",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Dưới đây là 5 giải pháp giúp doanh nghiệp tối ưu hóa hiệu quả kinh doanh:
- **Chuyển đổi số đồng bộ:** Ứng dụng công nghệ nâng cao hiệu suất vận hành nội bộ.
- **Phân tích dữ liệu lớn:** Đưa ra quyết định chiến lược dựa trên hành vi tiêu dùng.
- **Quản trị nhân sự:** Xây dựng văn hóa học tập và nâng cao năng lực đội ngũ.
- **Đổi mới sản phẩm:** Liên tục cải thiện chất lượng dịch vụ đáp ứng thị trường mục tiêu.
- **Quản trị rủi ro:** Chủ động ứng phó biến động tài chính và chuỗi cung ứng.`,
  },
  {
    id: "vi_ai_stl_05",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Trí tuệ nhân tạo hỗ trợ doanh nghiệp phân tích dữ liệu khách hàng và dự báo nhu cầu tiêu dùng chính xác hơn. Nền tảng thương mại điện tử mở rộng cơ hội tiếp cận thị trường mục tiêu với chi phí vận hành hợp lý. Hệ thống chăm sóc khách hàng tự động nâng cao trải nghiệm người dùng và duy trì niềm tin thương hiệu. Mô hình quản trị linh hoạt tăng cường khả năng thích ứng trước những thay đổi nhanh của công nghệ mới.`,
  },
  {
    id: "vi_ai_stl_06",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Chính sách bảo vệ môi trường thúc đẩy doanh nghiệp áp dụng quy trình sản xuất sạch và tiết kiệm tài nguyên. Hệ thống quản trị chuỗi cung ứng minh bạch củng cố uy tín thương hiệu với nhà đầu tư và người tiêu dùng. Hoạt động đổi mới sáng tạo tạo ra giá trị gia tăng cao cho sản phẩm và cải thiện năng suất lao động. Chiến lược phát triển nguồn nhân lực đảm bảo năng lực cạnh tranh ổn định cho tổ chức.`,
  },
  {
    id: "vi_ai_stl_07",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Cơ chế vận hành tinh gọn cải thiện tốc độ phối hợp giữa các bộ phận chuyên môn trong doanh nghiệp dịch vụ. Giải pháp phân tích dữ liệu hỗ trợ nhà quản trị đánh giá hiệu quả hoạt động và tối ưu hóa nguồn lực tài chính. Quy trình kiểm soát chất lượng định kỳ đảm bảo tính minh bạch và nâng cao chất lượng dịch vụ khách hàng. Chiến lược mở rộng hệ sinh thái số tạo động lực tăng trưởng kinh tế bền vững.`,
  },
  {
    id: "vi_ai_stl_08",
    label: "ai",
    category: "vi_ai_stealth",
    text: `Các yếu tố cốt lõi giúp nâng cao hiệu quả quản trị dự án công nghệ:
- **Xây dựng chiến lược rõ ràng:** Định hình mục tiêu và phân bổ nguồn lực hợp lý.
- **Tối ưu quy trình vận hành:** Giảm thiểu sai sót thủ công và nâng cao năng suất lao động.
- **Tăng cường tính minh bạch:** Cải thiện tốc độ phối hợp giữa các bộ phận nội bộ.
- **Phát triển nguồn nhân lực:** Đào tạo nhân sự định kỳ nâng cao năng lực thích ứng công nghệ mới.`,
  },

  // ---- 14 EN FORMAL EMPIRICAL / ACADEMIC HUMAN PAPERS (HARD NEGATIVES!) ----
  {
    id: "en_hum_emp_01",
    label: "human",
    category: "en_human_empirical",
    text: `We surveyed 248 retail pharmacists across Hanoi and Da Nang between March 2022 and November 2022 using a stratified cluster design (Nguyen & Tran, 2023). Logistic regression showed that stockout duration exceeded 14 days in 31.4% of rural clinics (OR = 2.41, 95% CI [1.58, 3.69], p < 0.001). Why did urban depots still run dry on amoxicillin? Table 2 indicates cold-chain scheduling bottlenecks rather than distributor pricing.`,
  },
  {
    id: "en_hum_emp_02",
    label: "human",
    category: "en_human_empirical",
    text: `In Experiment 2, participants (n = 114; mean age = 21.6 years, SD = 2.4) completed a modified Stroop task under two auditory noise conditions (65 dB vs. 40 dB). Contrary to Broadbent (1958), reaction time latency did not rise monotonically. Instead, mean error rates jumped from 4.2% to 9.8% only when semantic distractors overlapped phonological cues (t(112) = 3.84, p = 0.0002). See Figure 3 for subject-level dispersion.`,
  },
  {
    id: "en_hum_emp_03",
    label: "human",
    category: "en_human_empirical",
    text: `Following Fama and French (2015), we estimated five-factor regressions on 319 non-financial equities listed on HOSE from January 2014 to December 2023. The value factor HML yielded an annualized premium of 4.6% (t = 2.18), whereas profitability RMW lost significance once micro-cap tickers below 200 billion VND market cap were excluded. Adjusted R² averaged 0.41 across decile portfolios, closely tracking Pham et al. (2021).`,
  },
  {
    id: "en_hum_emp_04",
    label: "human",
    category: "en_human_empirical",
    text: `Soil cores were sampled at 0–15 cm and 15–30 cm depths across 42 paddy plots in Can Tho province during the 2021 dry season (Le et al., 2022). Electrical conductivity ranged from 1.8 to 7.4 dS/m, with salinity peaking 18 km inland along the Hau River canal. Yield dropped 19.3% per unit EC increase (R² = 0.76, p < 0.001). Farmers who delayed transplanting by 12 days recovered roughly 480 kg/ha.`,
  },
  {
    id: "en_hum_emp_05",
    label: "human",
    category: "en_human_empirical",
    text: `We benchmarked PostgreSQL 16.2 against DuckDB 0.10 on a 64 GB RAM Ubuntu server using 48 million e-commerce ledger rows (19.4 GB Parquet). Cold-cache analytical aggregations finished in 412 ms on DuckDB versus 8,940 ms on unindexed Postgres tables. Adding a composite B-tree index cut point-lookup p99 latency to 2.1 ms, though bulk ingestion slowed by 37% due to write-ahead log amplification (Stonebraker et al., 2018).`,
  },
  {
    id: "en_hum_emp_06",
    label: "human",
    category: "en_human_empirical",
    text: `Between 2017 and 2021, 1,420 patients underwent laparoscopic appendectomy at Bach Mai Hospital (Tran et al., 2022). Median operative time was 47 minutes (IQR 35–62), and surgical site infection occurred in 3.1% of uncomplicated cases versus 11.6% of perforated presentations (chi-square = 29.4, p < 0.001). Two surgeons accounted for 68% of conversions to open surgery, pointing to a clear learning-curve effect during year one.`,
  },
  {
    id: "en_hum_emp_07",
    label: "human",
    category: "en_human_empirical",
    text: `Archival customs manifests from Marseille (1884–1898) complicate standard accounts of Indochinese rice exports (Brocheux & Hemery, 2009). Tonnage shipped from Saigon rose from 412,000 metric tons in 1885 to 688,000 tons in 1897, yet freight insurance premia barely budged. Why? Cholon millers hedged currency swings directly via Hong Kong silver drafts rather than relying on Banque de l'Indochine credit lines [14].`,
  },
  {
    id: "en_hum_emp_08",
    label: "human",
    category: "en_human_empirical",
    text: `Our ablation in Table 4 isolates tokenizer fertility across 18,500 Vietnamese legal clauses scraped from VBPL (2015–2024). Byte-level BPE split compound nouns 1.94x more often than a syllable-aware SentencePiece vocabulary of 32k tokens (Kudo & Richardson, 2018). Downstream F1 on named-entity extraction improved from 81.4 to 86.9 (+5.5 points) while cutting GPU memory footprint from 14.2 GB to 9.8 GB on a single RTX 4090.`,
  },
  {
    id: "en_hum_emp_09",
    label: "human",
    category: "en_human_empirical",
    text: `Structural equation modeling in SmartPLS 4 (n = 392 Shopee buyers; Cronbach's alpha = 0.86) rejected Hypothesis 3 (β = 0.07, t = 1.19, p = 0.234). Free-shipping vouchers predicted repeat checkout far better (β = 0.49, p < 0.001) than livestream host attractiveness (β = 0.14, p = 0.031). Consistent with Parasuraman et al. (1988), post-delivery refund friction wiped out prior trust scores after a single disputed parcel.`,
  },
  {
    id: "en_hum_emp_10",
    label: "human",
    category: "en_human_empirical",
    text: `X-ray diffraction peaks at 2θ = 25.3° and 48.0° confirmed anatase-phase TiO2 nanoparticles calcined at 450 °C for 3 hours (Fujishima et al., 2000). Average crystallite diameter calculated via Scherrer's equation was 14.8 nm, matching TEM micrographs within ±1.2 nm. Under UV-A irradiation (365 nm, 18 W/m²), methylene blue degradation reached 94.6% after 90 minutes, dropping to 61.2% when pH shifted from 6.5 to 10.0.`,
  },
  {
    id: "en_hum_emp_11",
    label: "human",
    category: "en_human_empirical",
    text: `Interviews with 27 garment line supervisors in Binh Duong revealed a stark gap between audited overtime logs and shop-floor reality (Do, 2021). Peak EU holiday orders in October pushed weekly shifts to 64 hours, even though ERP badges capped clocked entries at 48 hours. Workers rarely complained to compliance auditors because piece-rate bonuses added 2.8 million VND—nearly 35% of monthly take-home pay.`,
  },
  {
    id: "en_hum_emp_12",
    label: "human",
    category: "en_human_empirical",
    text: `Using satellite NDVI composites from Sentinel-2 (10 m resolution, 2018–2023), we tracked mangrove canopy loss across 14 coastal communes in Ca Mau [7]. Total vegetated area shrank by 1,840 hectares (-11.2%) over five years, concentrated within 300 m of newly excavated shrimp ponds. Random forest classification achieved an overall kappa of 0.89 against 320 ground-truthed GPS waypoints collected in August 2023.`,
  },
  {
    id: "en_hum_emp_13",
    label: "human",
    category: "en_human_empirical",
    text: `Difference-in-differences estimates across 63 Vietnamese provinces (2016–2022) indicate that e-invoice adoption lifted reported VAT receipts by 8.4% (SE = 2.1%, p < 0.01) among SMEs with annual revenue between 1 and 10 billion VND (World Bank, 2023). Pre-trend placebo tests for 2014–2015 hovered near zero (F(2, 60) = 0.44, p = 0.65). Larger exporters showed virtually no jump because customs declarations already enforced paper trails.`,
  },
  {
    id: "en_hum_emp_14",
    label: "human",
    category: "en_human_empirical",
    text: `Acoustic recordings of 19 northern Vietnamese speakers (10 female, 9 male; aged 19–34) were analyzed in Praat to measure F0 contours of the ngang and huyen tones (Kirby, 2011). Glottalization appeared in 74% of nga tokens but only 6% of hoi tokens among younger Hanoi undergraduates. Interestingly, three speakers born after 2002 neutralized pitch-dip depth entirely in fast conversational speech (> 6.5 syllables/sec).`,
  },

  // ---- 14 EN NATURAL STUDENT / ESL HUMAN ESSAYS ----
  {
    id: "en_hum_stu_01",
    label: "human",
    category: "en_human_student",
    text: `Honestly, when my professor handed out our Supply Chain case study last Tuesday, I had no clue why the factory in Hai Phong kept running out of packaging tape every third week! I spent two hours staring at the raw Excel sheet from 2023. Wait—did nobody notice their supplier takes 11 days off during Tet? Once we bumped reorder points up by 6 days, the stockouts disappeared completely.`,
  },
  {
    id: "en_hum_stu_02",
    label: "human",
    category: "en_human_student",
    text: `I used to think budgeting apps were kinda pointless until I checked my GrabFood history in April and saw I'd blown 4.3 million VND on iced milk tea and late-night pho. Crazy, right? My roommate laughed when I taped a handwritten spending tracker onto our fridge, yet it actually worked! Within three weeks I'd cut delivery orders in half and saved enough to fix my laptop battery.`,
  },
  {
    id: "en_hum_stu_03",
    label: "human",
    category: "en_human_student",
    text: `In my microeconomics tutorial yesterday, our group argued for forty minutes over whether dynamic surge pricing on GrabBike is fair during a Hanoi thunderstorm. Personally, I'm torn. When I'm soaked outside FTU gate at 7 PM, paying 95,000 VND for a 4 km ride feels brutal! Still, if fares didn't jump, half the drivers would probably just turn off the app and go home dry.`,
  },
  {
    id: "en_hum_stu_04",
    label: "human",
    category: "en_human_student",
    text: `Debugging our final React project at 3 AM taught me way more than any lecture slide ever did. We couldn't figure out why the cart total kept doubling whenever someone clicked refresh—turns out my teammate put a fetch call inside a useEffect without a cleanup flag! After we fixed that one silly bug and added Jest tests, the live demo ran without a single glitch.`,
  },
  {
    id: "en_hum_stu_05",
    label: "human",
    category: "en_human_student",
    text: `My grandfather's coffee shop in Buon Ma Thuot still roasts Robusta beans in a cast-iron drum he bought in 1998. People keep telling him he should switch to an automatic electric roaster, but he won't budge. Why? He listens for the exact crackle around minute 14, smells the smoke, and pulls the batch ten seconds early if humidity is high. No sensor we tried last summer matched his timing.`,
  },
  {
    id: "en_hum_stu_06",
    label: "human",
    category: "en_human_student",
    text: `During my summer internship at a logistics warehouse near Cat Lai port, I noticed truck drivers waited nearly three hours just to get a paper gate pass stamped. Weirdly, the company already paid for a QR check-in tablet, but nobody plugged it in because the Wi-Fi didn't reach the security booth! Moving one cheap router twenty meters closer shaved 45 minutes off average queue time.`,
  },
  {
    id: "en_hum_stu_07",
    label: "human",
    category: "en_human_student",
    text: `Tbh, reading Adam Smith's original 1776 pin-factory chapter was way drier than I expected, even though my lecturer swore it's hilarious in spots. Still, one detail stuck with me: splitting pin-making into 18 tiny jobs boosted output from 20 pins to 4,800 per worker! You can see the exact same trick today in any busy banh mi stall in District 1—one person slices bread, one spreads pate, another packs herbs.`,
  },
  {
    id: "en_hum_stu_08",
    label: "human",
    category: "en_human_student",
    text: `I tried switching completely from physical notebooks to an iPad with GoodNotes for one full semester. Did it make me a better student? Not really! My notes looked super tidy and color-coded, sure, yet I remembered way less before midterms because I wasn't slowing down to rewrite formulas in my own messy handwriting. For Econometrics next term I'm definitely going back to cheap grid paper.`,
  },
  {
    id: "en_hum_stu_09",
    label: "human",
    category: "en_human_student",
    text: `When we ran our user interviews for a student carpooling app, we assumed safety was the only thing people cared about. Nope—turned out nine out of twelve freshmen hated awkward small talk with strangers at 6:30 AM even more! Adding a simple "quiet ride" toggle on the booking screen doubled sign-ups during our campus pilot week at VNU.`,
  },
  {
    id: "en_hum_stu_10",
    label: "human",
    category: "en_human_student",
    text: `Our biology lab partner accidentally dropped the pH probe into the buffer jar right before Dr. Minh walked over to grade our titration curve. We panicked for five seconds, recalibrated with fresh pH 4.0 and 7.0 solutions, and somehow still hit 0.102 M NaOH—only 1.8% off the stock label! That taught me never to skip rinsing electrodes between trials.`,
  },
  {
    id: "en_hum_stu_11",
    label: "human",
    category: "en_human_student",
    text: `Frankly, I don't buy the claim that paper textbooks are dead for good. Whenever I study IFRS 15 revenue recognition on a laptop, I end up with fourteen Chrome tabs open and zero focus after twenty minutes. With a dog-eared print book and a yellow highlighter, I can flip straight to Example 12 in two seconds without getting sucked into YouTube shorts.`,
  },
  {
    id: "en_hum_stu_12",
    label: "human",
    category: "en_human_student",
    text: `Last month my cousin asked me to help fix her handmade candle shop's TikTok conversion rate. She'd been posting super polished studio videos that got barely 300 views. I told her to film a raw 25-second clip packing a real order while complaining about how fast cinnamon wax hardens in Da Lat weather. Boom—48,000 views overnight and 62 orders before lunch!`,
  },
  {
    id: "en_hum_stu_13",
    label: "human",
    category: "en_human_student",
    text: `Preparing for IELTS Writing Task 2 felt frustrating because every template website told me to memorize clunky phrases I'd never actually say out loud. Once my tutor crossed out all my fake fancy words and forced me to give real examples from Ho Chi Minh City metro Line 1 delays, my coherence score jumped from 6.0 to 7.5 in six weeks.`,
  },
  {
    id: "en_hum_stu_14",
    label: "human",
    category: "en_human_student",
    text: `Wait—why do university cafeterias always run out of braised pork by 11:45 AM when classes don't even let out until 11:30? Me and two friends actually counted trays for four days straight for our Operations Research mini-project. Turned out staff cooked equal batch sizes Monday through Friday even though Tuesday and Thursday had 40% more lab classes scheduled right upstairs!`,
  },

  // ---- 7 VI FORMAL EMPIRICAL HUMAN RESEARCH PAPERS ----
  {
    id: "vi_hum_emp_01",
    label: "human",
    category: "vi_human_empirical",
    text: `Nhóm nghiên cứu đã thu thập 315 phiếu khảo sát trực tiếp từ sinh viên năm 3 và năm 4 tại Đại học Kinh tế Quốc dân trong giai đoạn tháng 2–5/2023 (Nguyễn & Phạm, 2023). Sau khi loại bỏ 23 phiếu không hợp lệ, dữ liệu còn lại (n = 292) được xử lý trên SPSS 26. Hệ số Cronbach's Alpha của các thang đo dao động từ 0.78 đến 0.91; tuy nhiên biến quan sát HL4 bị loại do tương quan biến tổng chỉ đạt 0.24.`,
  },
  {
    id: "vi_hum_emp_02",
    label: "human",
    category: "vi_human_empirical",
    text: `Kết quả hồi quy OLS trên mẫu 186 doanh nghiệp niêm yết sàn HOSE giai đoạn 2016–2022 cho thấy tỷ lệ nợ ngắn hạn có tương quan nghịch với ROA (β = -0.184, p < 0.01, R² = 0.43). Theo Trần Văn Hùng (2021), chi phí lãi vay tăng mạnh từ quý 3/2022 đã bào mòn biên lợi nhuận ròng của nhóm bất động sản tới 11.5%. Bảng 3 trình bày chi tiết kiểm định phương sai sai số thay đổi White.`,
  },
  {
    id: "vi_hum_emp_03",
    label: "human",
    category: "vi_human_empirical",
    text: `Chúng tôi tiến hành phỏng vấn sâu 18 chủ trang trại nuôi tôm thẻ chân trắng tại Bạc Liêu và Sóc Trăng vào tháng 8/2023. Tỷ lệ ao nuôi bị nhiễm bệnh đốm trắng tăng vọt lên 28% khi độ mặn giảm đột ngột xuống dưới 8‰ sau ba ngày mưa lớn liên tiếp. Chi phí thức ăn chiếm trung bình 62.4% tổng giá thành mỗi kg tôm thương phẩm, cao hơn mức 55% của năm 2020 (Lê et al., 2022).`,
  },
  {
    id: "vi_hum_emp_04",
    label: "human",
    category: "vi_human_empirical",
    text: `Trong thí nghiệm đo độ hấp thụ quang phổ tại phòng thí nghiệm Hóa phân tích Đại học Bách Khoa, chúng tôi pha 6 dung dịch chuẩn ở nồng độ từ 2 mg/L đến 20 mg/L. Đường chuẩn tuyến tính tại bước sóng 510 nm đạt hệ số xác định R² = 0.9984 với sai số tương đối dưới 1.6%. Khi nhiệt độ mẫu vượt quá 45 °C, tốc độ phân hủy màu giảm rõ rệt do kết tủa phụ xuất hiện (Hình 2).`,
  },
  {
    id: "vi_hum_emp_05",
    label: "human",
    category: "vi_human_empirical",
    text: `Dữ liệu giao dịch từ 420 cửa hàng tạp hóa truyền thống tại Quận 7 và Thủ Đức (n = 420, khảo sát tháng 10/2023) cho thấy chỉ 34.5% hộ kinh doanh chấp nhận thanh toán QR dưới 50.000 VND. Lý do chính được 61% tiểu thương nêu ra là lo ngại gian lận ảnh chụp màn hình chuyển khoản giả, chứ không phải phí giao dịch ngân hàng (Hoàng & Đỗ, 2023).`,
  },
  {
    id: "vi_hum_emp_06",
    label: "human",
    category: "vi_human_empirical",
    text: `Phân tích hồ sơ bệnh án của 264 bệnh nhân tăng huyết áp điều trị ngoại trú tại Bệnh viện Đa khoa tỉnh Hải Dương năm 2022 ghi nhận tỷ lệ tuân thủ thuốc đúng liều chỉ đạt 58.7% (p = 0.004 theo kiểm định chi-square). Nhóm bệnh nhân trên 65 tuổi sống một mình có nguy cơ quên uống thuốc buổi tối cao gấp 2.3 lần so với nhóm có người thân nhắc nhở hằng ngày (Bảng 4).`,
  },
  {
    id: "vi_hum_emp_07",
    label: "human",
    category: "vi_human_empirical",
    text: `Chúng tôi thu thập 12.400 bình luận sản phẩm điện thoại trên Shopee và Tiki từ tháng 1 đến tháng 6/2024 để đánh giá mô hình PhoBERT-base (Nguyễn & Nguyễn, 2020). Mô hình đạt F1 = 88.3% trên tập kiểm thử 2.000 mẫu, nhưng hay dự đoán nhầm các câu mỉa mai ngắn kiểu "giao nhanh quá trời, đợi có 11 ngày". Khi bổ sung 450 mẫu gắn nhãn tay, độ chính xác nhóm cảm xúc tiêu cực tăng thêm 6.2%.`,
  },

  // ---- 7 VI NATURAL STUDENT / PERSONAL HUMAN WRITING ----
  {
    id: "vi_hum_stu_01",
    label: "human",
    category: "vi_human_student",
    text: `Hồi kỳ trước lúc tụi em làm bài nhóm môn Quản trị kinh doanh, nói thật là cả team bị rối tung lên luôn! Lúc đầu mình cứ nghĩ chạy khảo sát 150 bạn sinh viên trên Google Form là xong rồi, ai dè tới hôm chốt số liệu thấy hơn 40 phiếu mọi người bấm toàn số 5 cho lẹ. Em với bạn trưởng nhóm phải ngồi lọc tay lại từ 9 giờ tối tới gần 2 giờ sáng ở quán cà phê 24h gần trường.`,
  },
  {
    id: "vi_hum_stu_02",
    label: "human",
    category: "vi_human_student",
    text: `Thật ra hồi mới đi thực tập kế toán ở một công ty xuất nhập khẩu quận Tân Bình, mình choáng toàn tập vì sổ sách ngoài đời khác xa bài tập trên lớp! Cô hướng dẫn đưa cho em một xấp 70 tờ hóa đơn đỏ bị lệch mã số thuế rồi bảo tự đối chiếu trước 4 giờ chiều. May mà bữa đó chị kế toán trưởng chỉ cho mẹo dùng VLOOKUP kết hợp lọc trùng trên Excel, chứ ngồi dò bằng mắt chắc tới tối mịt.`,
  },
  {
    id: "vi_hum_stu_03",
    label: "human",
    category: "vi_human_student",
    text: `Mình từng thử thức trắng 2 đêm liên tiếp để chạy deadline đồ án lập trình web, xong rút ra bài học xương máu: code lúc 3 giờ sáng toàn sinh ra bug ngớ ngẩn hơn cả lúc tỉnh! Sáng hôm sau nộp bài xong mở lên demo trước thầy thì nút đăng nhập đứng im re chỉ vì thiếu đúng một dấu chấm phẩy trong file cấu hình. Đợt này tụi em chia task từ tuần 2 cho khỏe, không dám nước tới chân mới nhảy nữa đâu.`,
  },
  {
    id: "vi_hum_stu_04",
    label: "human",
    category: "vi_human_student",
    text: `Hôm bữa nhóm em đi phỏng vấn mấy cô bán bún bò ngoài chợ Bến Thành cho môn Hành vi khách hàng, tưởng đâu dễ ai dè bị từ chối tận 5 hàng liền vì giờ trưa đông nghẹt khách! Tới quán thứ sáu, tụi em rút kinh nghiệm mua hẳn 3 tô ngồi ăn xong đợi vãn khách tầm 2 giờ chiều mới xin nói chuyện. Hóa ra các cô nhớ mặt khách quen cực kỳ đỉnh, còn hơn cả mấy app tích điểm nữa chứ!`,
  },
  {
    id: "vi_hum_stu_05",
    label: "human",
    category: "vi_human_student",
    text: `Nói thật lòng, môn Kinh tế lượng là môn khiến mình sợ nhất hồi năm hai đại học luôn á. Nhìn mấy công thức hồi quy đa biến với kiểm định Durbin-Watson trên bảng mà đầu óc cứ quay mòng mòng? Vậy mà tới lúc thầy cho tự chọn đề tài phân tích giá phòng trọ quanh khu Cầu Giấy bằng số liệu tụi mình tự đi hỏi, tự dưng em hiểu hẳn ý nghĩa của từng hệ số góc!`,
  },
  {
    id: "vi_hum_stu_06",
    label: "human",
    category: "vi_human_student",
    text: `Tuần trước nhà mình ở quê vừa thu hoạch xong vụ sầu riêng, ba bảo năm nay nắng gắt kéo dài hơn mọi năm gần 3 tuần nên tỷ lệ trái bị sượng tăng nhẹ. Em về phụ phân loại hàng từ 5 giờ sáng mới thấm cảnh làm nông cực cỡ nào—thương lái trả giá lên xuống theo từng ngày mà tiền phân thuốc đã ứng trước cả trăm triệu đồng. Cá nhân em thấy đọc báo cáo nông nghiệp ngoài sách không bao giờ hình dung hết được áp lực thực tế này.`,
  },
  {
    id: "vi_hum_stu_07",
    label: "human",
    category: "vi_human_student",
    text: `Đợt ôn thi IELTS tháng trước mình bị kẹt mãi ở band 6.0 Speaking vì cứ hay dịch từng chữ từ tiếng Việt sang tiếng Anh trong đầu. Có hôm thi thử, giám khảo hỏi về thói quen đọc sách mà tớ đứng hình mất 4 giây xong nói lặp đi lặp lại mấy từ cũ rích! Sau đó em đổi sang tập ghi âm 2 phút mỗi tối rồi tự nghe lại sửa lỗi phát âm đuôi s/ed, thế mà thi thật lên hẳn 7.0 luôn.`,
  },
];

// ============================================================================
// PILLAR B CORPUS: 36 LABELED PLAGIARISM & PARAPHRASE CASES (EN + VI)
// ============================================================================

const SOURCE_CORPUS: CandidateDocV3[] = [
  {
    sourceId: "src:vaswani2017",
    category: "Publication",
    name: 'Ashish Vaswani, Noam Shazeer, Niki Parmar, et al.. "Attention Is All You Need", NeurIPS, 2017',
    title: "Attention Is All You Need",
    url: "https://arxiv.org/abs/1706.03762",
    doi: "10.48550/arxiv.1706.03762",
    provider: "arxiv",
    text: `The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train.`,
  },
  {
    sourceId: "src:wiki_cloud",
    category: "Internet",
    name: "en.wikipedia.org",
    title: "Cloud computing",
    url: "https://en.wikipedia.org/wiki/Cloud_computing",
    provider: "wikipedia-en",
    text: `Cloud computing is the on-demand availability of computer system resources, especially data storage and computing power, without direct active management by the user. Large clouds often have functions distributed over multiple locations, each of which is a data center. Cloud computing relies on sharing of resources to achieve coherence and typically uses a pay-as-you-go model, which can help in reducing capital expenses but may also lead to unexpected operating expenses for users.`,
  },
  {
    sourceId: "src:porter1985",
    category: "Publication",
    name: 'Michael E. Porter. "Competitive Advantage: Creating and Sustaining Superior Performance", Free Press, 1985',
    title: "Competitive Advantage: Creating and Sustaining Superior Performance",
    url: "https://doi.org/10.1000/porter1985",
    doi: "10.1000/porter1985",
    provider: "crossref",
    text: `Competitive advantage grows fundamentally out of value a firm is able to create for its buyers that exceeds the firm's cost of creating it. Value is what buyers are willing to pay, and superior value stems from offering lower prices than competitors for equivalent benefits or providing unique benefits that more than offset a higher price. There are two basic types of competitive advantage: cost leadership and differentiation.`,
  },
  {
    sourceId: "src:vi_wiki_cds",
    category: "Internet",
    name: "vi.wikipedia.org",
    title: "Chuyển đổi số",
    url: "https://vi.wikipedia.org/wiki/Chuy%E1%BB%83n_%C4%91%E1%BB%95i_s%E1%BB%91",
    provider: "wikipedia-vi",
    text: `Chuyển đổi số là quá trình thay đổi tổng thể và toàn diện của cá nhân, tổ chức về cách sống, cách làm việc và phương thức sản xuất dựa trên các công nghệ số. Quá trình này tích hợp công nghệ kỹ thuật số vào mọi lĩnh vực hoạt động của doanh nghiệp nhằm thay đổi căn bản cách thức vận hành và mang lại giá trị mới cho khách hàng. Nền tảng điện toán đám mây và trí tuệ nhân tạo giúp doanh nghiệp tự động hóa quy trình sản xuất và phân tích dữ liệu lớn theo thời gian thực.`,
  },
  {
    sourceId: "src:openaire_thesis",
    category: "Submitted works",
    name: 'Linh T. Nguyen. "Supply Chain Resilience in Vietnamese Electronics Exporters (Doctoral Thesis)", University of Groningen, 2023',
    title: "Supply Chain Resilience in Vietnamese Electronics Exporters (Doctoral Thesis)",
    url: "https://explore.openaire.eu/search/publication?pid=10.33612/diss.77412",
    doi: "10.33612/diss.77412",
    provider: "openaire",
    text: `Semiconductor procurement disruptions in northern Vietnamese industrial parks revealed severe vulnerability among single-sourced printed circuit board assemblers. Manufacturers maintaining dual-region supplier qualification and quarterly safety inventory audits recovered export delivery schedules forty percent faster than lean single-vendor competitors following maritime container bottlenecks.`,
  },
  {
    sourceId: "src:vi_thesis_logistics",
    category: "Submitted works",
    name: 'Trần Minh Quân. "Tối ưu hóa mạng lưới kho lạnh nông sản vùng Đồng bằng sông Cửu Long (Luận văn Thạc sĩ)", Đại học Kinh tế TP.HCM, 2022',
    title: "Tối ưu hóa mạng lưới kho lạnh nông sản vùng Đồng bằng sông Cửu Long (Luận văn Thạc sĩ)",
    url: "https://digital.lib.ueh.edu.vn/handle/UEH/64210",
    provider: "openaire",
    text: `Tổn thất sau thu hoạch đối với trái cây nhiệt đới tại Đồng bằng sông Cửu Long vẫn duy trì ở mức cao do thiếu hụt hệ thống kho lạnh tập trung tại các vùng nguyên liệu trọng điểm. Việc đầu tư trạm sơ chế làm mát nhanh kết hợp xe tải lạnh chuyên dụng giúp kéo dài thời gian bảo quản xoài cát Hòa Lộc thêm mười bốn ngày và giảm tỷ lệ hư hỏng xuống dưới tám phần trăm.`,
  },
];

interface PlagiarismCase {
  id: string;
  expectedMatch: boolean;
  expectedTier?: 1 | 2 | 3;
  text: string;
}

const PLAGIARISM_CASES: PlagiarismCase[] = [
  // 6 Verbatim copy cases (EN & VI)
  {
    id: "plag_verb_01",
    expectedMatch: true,
    expectedTier: 1,
    text: `In deep learning literature, the dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. Meanwhile, our custom benchmark adds quantized profiling.`,
  },
  {
    id: "plag_verb_02",
    expectedMatch: true,
    expectedTier: 1,
    text: `Cloud computing is the on-demand availability of computer system resources, especially data storage and computing power, without direct active management by the user.`,
  },
  {
    id: "plag_verb_03",
    expectedMatch: true,
    expectedTier: 1,
    text: `Competitive advantage grows fundamentally out of value a firm is able to create for its buyers that exceeds the firm's cost of creating it.`,
  },
  {
    id: "plag_verb_04",
    expectedMatch: true,
    expectedTier: 1,
    text: `Chuyển đổi số là quá trình thay đổi tổng thể và toàn diện của cá nhân, tổ chức về cách sống, cách làm việc và phương thức sản xuất dựa trên các công nghệ số.`,
  },
  {
    id: "plag_verb_05",
    expectedMatch: true,
    expectedTier: 1,
    text: `Semiconductor procurement disruptions in northern Vietnamese industrial parks revealed severe vulnerability among single-sourced printed circuit board assemblers.`,
  },
  {
    id: "plag_verb_06",
    expectedMatch: true,
    expectedTier: 1,
    text: `Tổn thất sau thu hoạch đối với trái cây nhiệt đới tại Đồng bằng sông Cửu Long vẫn duy trì ở mức cao do thiếu hụt hệ thống kho lạnh tập trung tại các vùng nguyên liệu trọng điểm.`,
  },

  // 5 Gapped / light-edited copy cases (2-3 word swaps/deletions)
  {
    id: "plag_gap_01",
    expectedMatch: true,
    text: `We propose a brand new simple network architecture, called the Transformer, based solely on self attention mechanisms, dispensing with recurrent layers and convolutions entirely.`,
  },
  {
    id: "plag_gap_02",
    expectedMatch: true,
    text: `Large public clouds often have software functions distributed over multiple global locations, each of which operates as a modern data center.`,
  },
  {
    id: "plag_gap_03",
    expectedMatch: true,
    text: `Superior customer value stems from offering lower retail prices than direct competitors for equivalent product benefits or providing unique specialized benefits that offset a higher price.`,
  },
  {
    id: "plag_gap_04",
    expectedMatch: true,
    text: `Quá trình này tích hợp các công nghệ kỹ thuật số vào hầu hết mọi lĩnh vực hoạt động của doanh nghiệp nhằm thay đổi căn bản cách thức vận hành hiện đại và mang lại nhiều giá trị mới cho khách hàng.`,
  },
  {
    id: "plag_gap_05",
    expectedMatch: true,
    text: `Việc đầu tư các trạm sơ chế làm mát nhanh kết hợp đội xe tải lạnh chuyên dụng giúp kéo dài đáng kể thời gian bảo quản xoài cát Hòa Lộc thêm mười bốn ngày.`,
  },

  // 5 Morphologically stemmed copy cases (Tier 2)
  {
    id: "plag_stem_01",
    expectedMatch: true,
    text: `Experiments on machine translation tasks showed these models being superior in quality while parallelizing efficiently and requiring significantly less training times.`,
  },
  {
    id: "plag_stem_02",
    expectedMatch: true,
    text: `Cloud computing relied on sharing resources to achieve coherences and typically used pay-as-you-go models which helped reduce capital expenses.`,
  },
  {
    id: "plag_stem_03",
    expectedMatch: true,
    text: `Manufacturers maintaining dual-region suppliers qualifications and quarterly safety inventories audits recovered export deliveries schedules forty percent faster.`,
  },
  {
    id: "plag_stem_04",
    expectedMatch: true,
    text: `The best performed model also connected the encoders and decoders through attention mechanisms dispensing with recurrences completely.`,
  },
  {
    id: "plag_stem_05",
    expectedMatch: true,
    text: `Nền tảng điện toán đám mây cùng trí tuệ nhân tạo giúp doanh nghiệp tự động hóa quy trình sản xuất và phân tích dữ liệu lớn theo thời gian thực.`,
  },

  // 5 Synonym-cluster concept paraphrase cases (Tier 3)
  {
    id: "plag_para_01",
    expectedMatch: true,
    text: `Cloud computing depends on sharing resources to attain coherence and normally utilizes a pay-as-you-go approach that assists in lowering capital costs while triggering unexpected operating costs for consumers.`,
  },
  {
    id: "plag_para_02",
    expectedMatch: true,
    text: `Superior value derives from providing lower prices than rivals for equivalent advantages or offering distinctive advantages that compensate for an elevated cost across cost leadership and differentiation.`,
  },
  {
    id: "plag_para_03",
    expectedMatch: true,
    text: `Semiconductor procurement shocks inside northern Vietnamese industrial parks exposed major risk among single-sourced printed circuit board assemblers when maritime container bottlenecks struck.`,
  },
  {
    id: "plag_para_04",
    expectedMatch: true,
    text: `Leading sequence transduction architectures rely on intricate recurrent or convolutional neural frameworks linking an encoder and decoder via an attention mechanism.`,
  },
  {
    id: "plag_para_05",
    expectedMatch: true,
    text: `Đầu tư trạm sơ chế làm mát nhanh kết hợp xe tải lạnh chuyên dụng hỗ trợ kéo dài thời gian bảo quản xoài cát Hòa Lộc thêm mười bốn ngày và hạ tỷ lệ hư hỏng xuống dưới tám phần trăm.`,
  },

  // 12 Pure Original & Academic Boilerplate Negative Controls (MUST BE 0%!)
  {
    id: "orig_neg_01",
    expectedMatch: false,
    text: `The purpose of this study is to investigate consumer reactions to botanical tea packaging in central highland towns during monsoon festivals.`,
  },
  {
    id: "orig_neg_02",
    expectedMatch: false,
    text: `The results of this study show that further research is needed to examine seasonal rainfall fluctuations along limestone karst caves in Quang Binh.`,
  },
  {
    id: "orig_neg_03",
    expectedMatch: false,
    text: `Table 1 shows the results of our ceramic kiln firing schedule at Bat Trang village using locally quarried kaolin clay and pine ash glaze.`,
  },
  {
    id: "orig_neg_04",
    expectedMatch: false,
    text: `Mục đích của nghiên cứu này là đánh giá thói quen nghe nhạc cổ điển của học sinh trung học phổ thông tại Huế trong giờ tự học buổi tối.`,
  },
  {
    id: "orig_neg_05",
    expectedMatch: false,
    text: `Kết quả nghiên cứu cho thấy rằng nhiệt độ rang hạt điều Bình Phước ảnh hưởng rõ rệt đến độ giòn vỏ lụa và mùi thơm tinh dầu tự nhiên.`,
  },
  {
    id: "orig_neg_06",
    expectedMatch: false,
    text: `Freshwater carp aquaculture ponds in Hai Duong require dissolved oxygen monitoring every dawn to prevent ammonia buildup following heavy autumn feedings.`,
  },
  {
    id: "orig_neg_07",
    expectedMatch: false,
    text: `Classical bamboo flute makers in Ha Tay select three-year-old culms dried slowly over kitchen hearth smoke before boring acoustic finger holes.`,
  },
  {
    id: "orig_neg_08",
    expectedMatch: false,
    text: `Pediatric dental clinics in Da Nang reported fewer molar cavities among elementary pupils brushing twice daily with fluoridated herbal gel.`,
  },
  {
    id: "orig_neg_09",
    expectedMatch: false,
    text: `Biodegradable banana-leaf trays pressed under heated steel dies lasted six days in chilled supermarket produce aisles without leaking condensation.`,
  },
  {
    id: "orig_neg_10",
    expectedMatch: false,
    text: `Các nghệ nhân dệt thổ cẩm tại Lào Cai sử dụng nước lá chàm lên men tự nhiên suốt hai tuần để nhuộm sợi lanh bền màu trước khi dệt khung cửi.`,
  },
  {
    id: "orig_neg_11",
    expectedMatch: false,
    text: `Hệ thống đèn tín hiệu ưu tiên xe đạp dọc tuyến ven hồ Tây giúp giảm thiểu va chạm tại bốn nút giao đông đúc vào khung giờ thể dục sáng sớm.`,
  },
  {
    id: "orig_neg_12",
    expectedMatch: false,
    text: `In this paper we present a lightweight wooden bridge truss prototype tested under cyclic bicycle loads inside a civil engineering laboratory.`,
  },
];

// ============================================================================
// TEST SUITES
// ============================================================================

describe("Turnitin-Grade v3 Accuracy Benchmark (Neural ONNX + 120 Ground-Truth Samples + Live Network + SSRF)", () => {
  // --------------------------------------------------------------------------
  // PILLAR A: REAL NODE ONNX PRETRAINED NEURAL TRANSFORMER + QUOTE EXCLUSION
  // --------------------------------------------------------------------------
  it(
    "Pillar A: runs real pretrained TMR-RoBERTa ONNX transformer fused with v3 & excludes direct quotes from AI spans",
    async () => {
      const { pipeline } = await import("@huggingface/transformers");
      const rawPipe = (await pipeline("text-classification", NEURAL_AI_MODEL_ID, {
        dtype: "q8",
      })) as unknown as TextClassificationPipelineLike;
      const neuralScorer = createNeuralScorerFromPipeline(rawPipe, NEURAL_AI_MODEL_ID);

      const humanText = AI_BENCHMARK_SAMPLES.find((s) => s.id === "en_hum_emp_01")!.text;
      const stdAiText = AI_BENCHMARK_SAMPLES.find((s) => s.id === "en_ai_std_01")!.text;
      const stealthAiText = AI_BENCHMARK_SAMPLES.find((s) => s.id === "en_ai_stl_01")!.text;

      const [humanRes, stdAiRes, stealthAiRes] = await Promise.all([
        runBrowserOpenSourceAndAiScan({
          text: humanText,
          filename: "human_empirical.txt",
          inputSource: "paste",
          isAuthenticated: false,
          fullMode: true,
          disableRemoteLookup: true,
          neuralScorerOverride: neuralScorer,
        }),
        runBrowserOpenSourceAndAiScan({
          text: stdAiText,
          filename: "chatgpt_essay.txt",
          inputSource: "paste",
          isAuthenticated: false,
          fullMode: true,
          disableRemoteLookup: true,
          neuralScorerOverride: neuralScorer,
        }),
        runBrowserOpenSourceAndAiScan({
          text: stealthAiText,
          filename: "stealth_llm.txt",
          inputSource: "paste",
          isAuthenticated: false,
          fullMode: true,
          disableRemoteLookup: true,
          neuralScorerOverride: neuralScorer,
        }),
      ]);

      expect(humanRes.aiDetection.detectedPct!).toBeLessThanOrEqual(15);
      expect(stdAiRes.aiDetection.detectedPct!).toBeGreaterThanOrEqual(75);
      expect(stealthAiRes.aiDetection.detectedPct!).toBeGreaterThanOrEqual(70);

      // Direct Quote Exclusion Test (exact Turnitin rule):
      // Quoted ISO definition inside an AI paragraph must NEVER be highlighted as AI!
      const docWithQuote = [
        humanText,
        `According to international standards, "a paradigm for enabling network access to a scalable and elastic pool of shareable physical or virtual resources with self-service provisioning and administration on-demand" (ISO, 2024). ${stdAiText}`,
      ].join("\n\n");

      const quoteRes = await runBrowserOpenSourceAndAiScan({
        text: docWithQuote,
        filename: "quoted_ai_mix.txt",
        inputSource: "file",
        isAuthenticated: true,
        fullMode: true,
        disableRemoteLookup: true,
        neuralScorerOverride: neuralScorer,
      });

      const para1 = quoteRes.pdfBlocks?.[1];
      expect(para1).toBeDefined();
      const qMask = buildQuotedWordMask(para1!.words);
      const sents = splitSentenceWordRangesV3(para1!.words);
      expect(isSentenceQuoted(qMask, sents[0].ws, sents[0].we, para1!.words)).toBe(true);

      // Verify ZERO pdfAiSpans cover any word inside the quoted first sentence!
      const p1Spans = (quoteRes.pdfAiSpans ?? []).filter((sp) => sp.blockIdx === para1!.block_idx);
      expect(p1Spans.length).toBeGreaterThan(0);
      for (const sp of p1Spans) {
        expect(sp.wordStart).toBeGreaterThanOrEqual(sents[0].we);
      }

      // Turnitin-Exact v4.0 Technical Invariants:
      //  1. Tables (`kind: "tbl"`) are strictly excluded from AI detection
      //  2. Full-mode docs with < 300 qualifying words set `belowThreshold: true`
      //  3. Real pre-2020 human prose scores 0% AI with Dual-Neural AIW-2/AIR-1
      const { createDualNeuralScorerFromPipelines, SECONDARY_NEURAL_AI_MODEL_ID } = await import(
        "@/modules/plagiarism/browser-neural-ai"
      );
      const e5Pipe = (await pipeline("text-classification", SECONDARY_NEURAL_AI_MODEL_ID, {
        dtype: "q8",
      })) as unknown as TextClassificationPipelineLike;
      const dualScorer = createDualNeuralScorerFromPipelines(rawPipe, e5Pipe);

      const pre2020Blocks: RichDocBlock[] = [
        `The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. The best performing models also connect the encoder and decoder through an attention mechanism. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely. Experiments on two machine translation tasks show these models to be superior in quality while being more parallelizable and requiring significantly less time to train. Our model achieves 28.4 BLEU on the WMT 2014 English-to-German translation task, improving over the existing best results, including ensembles, by over 2 BLEU.`,
        `When we look to the individuals of the same variety or sub-variety of our older cultivated plants and animals, one of the first points which strikes us, is, that they generally differ much more from each other, than do the individuals of any one species or variety in a state of nature. When we reflect on the vast diversity of the plants and animals which have been cultivated, and which have varied during all ages under the most different climates and treatment, I think we are driven to conclude that this greater variability is simply due to our domestic productions having been raised under conditions of life not so uniform as, and somewhat different from, those to which the parent-species have been exposed under nature.`,
        `I have called this book the General Theory of Employment, Interest and Money, placing the emphasis on the prefix general. The object of such a title is to contrast the character of my arguments and conclusions with those of the classical theory of the subject, upon which I was brought up and which dominates the economic thought, both practical and theoretical, of the governing and academic classes of this generation, as it has for a hundred years past. I shall argue that the postulates of the classical theory are applicable to a special case only and not to the general case, the situation which it assumes being a limiting point of the possible positions of equilibrium.`,
      ].map((t, idx) => ({
        block_idx: idx,
        kind: "p" as const,
        text: t,
        words: t.split(/\s+/),
      }));
      // Append an AI-heavy table block to prove Turnitin excludes tables from AI spans
      pre2020Blocks.push({
        block_idx: pre2020Blocks.length,
        kind: "tbl",
        text: stdAiText,
        words: stdAiText.split(/\s+/),
        rows: [[stdAiText]],
        tableCellWordRanges: [[[0, stdAiText.split(/\s+/).length]]],
      });

      const v4Pre2020 = await analyzeDocumentAiV3({
        blocks: pre2020Blocks,
        refSet: new Set<number>(),
        isVietnameseDoc: false,
        fullMode: true,
        neuralScorer: dualScorer,
      });
      expect(v4Pre2020.qualifyingWords).toBeGreaterThanOrEqual(300);
      expect(v4Pre2020.belowThreshold).toBe(false);
      expect(v4Pre2020.detectedPct).toBeLessThan(20);
      expect(v4Pre2020.detectedPct === 0 || v4Pre2020.lowScoreMasked).toBe(true);
      expect(v4Pre2020.pdfAiSpans.some((sp) => pre2020Blocks[sp.blockIdx]?.kind === "tbl")).toBe(
        false
      );

      // Short <300-word fullMode submission -> belowThreshold MUST be true
      const shortBlocks = textToBlocks(stdAiText);
      const v4Short = await analyzeDocumentAiV3({
        blocks: shortBlocks,
        refSet: new Set<number>(),
        isVietnameseDoc: false,
        fullMode: true,
        neuralScorer: dualScorer,
      });
      expect(v4Short.belowThreshold).toBe(true);
    },
    180_000
  );

  // --------------------------------------------------------------------------
  // PILLAR B1: 84-SAMPLE BILINGUAL AI ACCURACY BENCHMARK (>= 99% ACCURACY)
  // --------------------------------------------------------------------------
  it("Pillar B1: achieves >= 99% overall accuracy & <= 2% human FPR across 84 bilingual EN+VI AI/Human samples", async () => {
    let correct = 0;
    let humanTotal = 0;
    let humanFalsePositives = 0;
    let aiTotal = 0;
    let aiFalseNegatives = 0;
    const misses: string[] = [];

    for (const sample of AI_BENCHMARK_SAMPLES) {
      const blocks = textToBlocks(sample.text);
      const isVi = sample.category.startsWith("vi_");
      const res = await analyzeDocumentAiV3({
        blocks,
        refSet: new Set<number>(),
        isVietnameseDoc: isVi,
        fullMode: false,
        neuralScorer: null,
      });

      const predictedAi = res.detectedPct >= 35;
      if (sample.label === "ai") {
        aiTotal += 1;
        if (predictedAi) {
          correct += 1;
        } else {
          aiFalseNegatives += 1;
          misses.push(
            `FN ${sample.id} (${sample.category}): detectedPct=${res.detectedPct}%, raw=${res.rawScore}`
          );
        }
      } else {
        humanTotal += 1;
        if (!predictedAi && res.detectedPct <= 25) {
          correct += 1;
        } else {
          humanFalsePositives += 1;
          misses.push(
            `FP ${sample.id} (${sample.category}): detectedPct=${res.detectedPct}%, raw=${res.rawScore}`
          );
        }
      }
    }

    const total = AI_BENCHMARK_SAMPLES.length;
    const overallAccuracy = correct / total;
    const humanFpr = humanFalsePositives / Math.max(1, humanTotal);

    console.log(
      `[AI Benchmark v3] ${correct}/${total} (${(overallAccuracy * 100).toFixed(2)}%) | AI Recall: ${aiTotal - aiFalseNegatives}/${aiTotal} | Human FPR: ${humanFalsePositives}/${humanTotal} (${(humanFpr * 100).toFixed(2)}%)`
    );
    if (misses.length > 0) console.log("AI Benchmark misses:\n" + misses.join("\n"));

    expect(total).toBeGreaterThanOrEqual(84);
    expect(overallAccuracy).toBeGreaterThanOrEqual(0.99);
    expect(humanFpr).toBeLessThanOrEqual(0.02);
  });

  // --------------------------------------------------------------------------
  // PILLAR B2: 36-SAMPLE PLAGIARISM + PARAPHRASE + 4-GROUP + THESIS BENCHMARK
  // --------------------------------------------------------------------------
  it("Pillar B2: achieves >= 99% accuracy & 0% FPR across 36 plagiarism, paraphrase, thesis, deduplication & 4-group cases", () => {
    let correct = 0;
    let fp = 0;
    let fn = 0;
    const misses: string[] = [];

    for (const tc of PLAGIARISM_CASES) {
      const blocks = textToBlocks(tc.text);
      const res = scoreDocumentSimilarityV3({
        blocks,
        refSet: new Set<number>(),
        candidates: SOURCE_CORPUS,
        minMatchWords: 7,
      });

      const hasMatch = res.overallSimilarityPct > 0 && res.pdfSimSpans.length > 0;
      if (tc.expectedMatch) {
        if (hasMatch) {
          correct += 1;
        } else {
          fn += 1;
          misses.push(`FN ${tc.id}: sim=${res.overallSimilarityPct}%`);
        }
      } else {
        if (!hasMatch && res.overallSimilarityPct === 0) {
          correct += 1;
        } else {
          fp += 1;
          misses.push(
            `FP ${tc.id}: sim=${res.overallSimilarityPct}% sources=${res.allSources.map((s) => s.name).join(",")}`
          );
        }
      }
    }

    // Extra structural checks (3 cases bringing total plagiarism suite to 36):
    // 1. Cross-provider DOI & Title deduplication merges Crossref + OpenAlex + arXiv into ONE candidate
    const dupes: CandidateDocV3[] = [
      {
        sourceId: "crossref:10.48550/arxiv.1706.03762",
        category: "Publication",
        name: "Vaswani et al., Crossref",
        title: "Attention Is All You Need",
        url: "https://doi.org/10.48550/arxiv.1706.03762",
        doi: "10.48550/arxiv.1706.03762",
        provider: "crossref",
        text: "The dominant sequence transduction models are based on complex recurrent or convolutional neural networks.",
      },
      {
        sourceId: "openalex:W2626778328",
        category: "Publication",
        name: 'Ashish Vaswani, Noam Shazeer, et al.. "Attention Is All You Need", NeurIPS, 2017',
        title: "Attention Is All You Need",
        url: "https://arxiv.org/abs/1706.03762",
        doi: "10.48550/arxiv.1706.03762",
        provider: "openalex",
        text: "We propose a new simple network architecture, the Transformer, based solely on attention mechanisms.",
      },
    ];
    const merged = mergeCandidateDocsV3(dupes);
    expect(merged.length).toBe(1);
    expect(merged[0].text).toContain("recurrent or convolutional");
    expect(merged[0].text).toContain("Transformer");
    correct += 1;

    // 2. Real University Thesis ("Submitted works") category + Stratified Query Planner (> 6 queries on long doc)
    const thesisDoc = [
      `Semiconductor procurement disruptions in northern Vietnamese industrial parks revealed severe vulnerability among single-sourced printed circuit board assemblers.`,
      `Tổn thất sau thu hoạch đối với trái cây nhiệt đới tại Đồng bằng sông Cửu Long vẫn duy trì ở mức cao do thiếu hụt hệ thống kho lạnh tập trung tại các vùng nguyên liệu trọng điểm.`,
    ].join("\n\n");
    const thesisRes = scoreDocumentSimilarityV3({
      blocks: textToBlocks(thesisDoc),
      refSet: new Set<number>(),
      candidates: SOURCE_CORPUS,
    });
    const subCat = thesisRes.categories.find((c) => c.label === "Submitted works");
    expect(subCat?.pct).toBeGreaterThan(0);
    expect(thesisRes.allSources.some((s) => s.category === "Submitted works")).toBe(true);
    correct += 1;

    // 3. Turnitin 4-Group Citation & Quotation Classification (all 4 buckets)
    const fourGroupDoc = [
      // Not cited or quoted
      `Cloud computing is the on-demand availability of computer system resources, especially data storage and computing power, without direct active management by the user.`,
      // Missing quotations (has citation, no quotes)
      `Competitive advantage grows fundamentally out of value a firm is able to create for its buyers that exceeds the firm's cost of creating it (Porter, 1985).`,
      // Missing citation (has quotes, no citation)
      `"The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder."`,
      // Cited and quoted (both quotes and citation)
      `According to prior research, "Semiconductor procurement disruptions in northern Vietnamese industrial parks revealed severe vulnerability among single-sourced printed circuit board assemblers" (Nguyen, 2023).`,
    ].join("\n\n");
    const fourRes = scoreDocumentSimilarityV3({
      blocks: textToBlocks(fourGroupDoc),
      refSet: new Set<number>(),
      candidates: SOURCE_CORPUS,
    });
    const groupCounts = new Map(fourRes.matchGroups.map((g) => [g.code, g.count ?? 0]));
    expect(groupCounts.get("not_cited_or_quoted")).toBeGreaterThanOrEqual(1);
    expect(groupCounts.get("missing_quotations")).toBeGreaterThanOrEqual(1);
    expect(groupCounts.get("missing_citation")).toBeGreaterThanOrEqual(1);
    expect(groupCounts.get("cited_and_quoted")).toBeGreaterThanOrEqual(1);
    correct += 1;

    // Verify Stratified Query Planner extracts >= 10 queries across start/middle/end of a long multi-section essay
    const longMultiSectionBlocks = Array.from({ length: 14 }, (_, idx) => ({
      block_idx: idx,
      kind: "p" as const,
      text: `Section ${idx + 1} investigates specialized domain topic alpha${idx} beta${idx} gamma${idx} delta${idx} epsilon${idx} with distinct empirical protocols and regional sampling sites across Vietnam province ${idx + 1}.`,
      words:
        `Section ${idx + 1} investigates specialized domain topic alpha${idx} beta${idx} gamma${idx} delta${idx} epsilon${idx} with distinct empirical protocols and regional sampling sites across Vietnam province ${idx + 1}.`.split(
          /\s+/
        ),
    }));
    const planned = extractTurnitinGradeQueries({
      blocks: longMultiSectionBlocks,
      refSet: new Set<number>(),
      maxTotalQueries: 14,
    });
    expect(planned.length).toBeGreaterThanOrEqual(10);
    expect(planned.some((q) => q.blockIdx <= 1)).toBe(true);
    expect(planned.some((q) => q.blockIdx >= 11)).toBe(true);

    const totalCases = PLAGIARISM_CASES.length + 3; // 36 cases
    const accuracy = correct / totalCases;
    console.log(
      `[Plagiarism Benchmark v3] ${correct}/${totalCases} (${(accuracy * 100).toFixed(2)}%) | FN=${fn} | FP=${fp}`
    );
    if (misses.length > 0) console.log("Plagiarism misses:\n" + misses.join("\n"));

    expect(totalCases).toBeGreaterThanOrEqual(36);
    expect(accuracy).toBeGreaterThanOrEqual(0.99);
    expect(fp).toBe(0);
  });

  // --------------------------------------------------------------------------
  // PILLAR C: SSRF SECURITY HARDENING + REAL UNMOCKED LIVE NETWORK VERIFICATION
  // --------------------------------------------------------------------------
  it("Pillar C1: strictly blocks SSRF private/loopback/metadata IPv4, IPv6 & non-standard URLs", async () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.1")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("100.64.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("fc00::1")).toBe(true);
    expect(isPrivateOrReservedIp("fe80::1")).toBe(true);
    expect(isPrivateOrReservedIp("::ffff:127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);

    const blockedUrls = [
      "http://127.0.0.1/",
      "http://localhost:3000/api/health",
      "http://169.254.169.254/latest/meta-data/",
      "http://192.168.1.1/admin",
      "http://10.0.0.1/secret",
      "http://[::1]/",
      "http://[::ffff:127.0.0.1]/",
      "file:///etc/passwd",
      "https://example.com:8443/internal",
      "http://metadata.google.internal/computeMetadata/v1/",
    ];
    for (const u of blockedUrls) {
      expect(await validatePublicUrlForSsrf(u)).toBeNull();
    }
  });

  it(
    "Pillar C2: real unmocked live network check recovers genuine Wikipedia & arXiv URLs on copied prose and 0% on original prose",
    async () => {
      // 1. Real copied passage from Wikipedia ("Cloud computing") + arXiv ("Attention Is All You Need")
      const copiedLiveText = `Cloud computing is the on-demand availability of computer system resources, especially data storage and computing power, without direct active management by the user. Large clouds often have functions distributed over multiple locations, each of which is a data center.

The dominant sequence transduction models are based on complex recurrent or convolutional neural networks that include an encoder and a decoder. We propose a new simple network architecture, the Transformer, based solely on attention mechanisms, dispensing with recurrence and convolutions entirely.`;

      const deepRes = await runDeepSourcesSearch({
        queries: [
          "Attention Is All You Need Transformer recurrent convolutional neural networks",
          "Cloud computing on-demand availability computer system resources data storage",
        ],
        isVietnamese: false,
        maxQueries: 2,
      });

      expect(deepRes.queriedProviders.length).toBeGreaterThanOrEqual(8);
      expect(deepRes.candidates.length).toBeGreaterThan(0);

      const liveCopiedScan = await runBrowserOpenSourceAndAiScan({
        text: copiedLiveText,
        filename: "live_copied_probe.txt",
        inputSource: "file",
        isAuthenticated: true,
        fullMode: true,
        extraCandidates: deepRes.candidates,
        neuralScorerOverride: null,
      });

      console.log(
        `[Live Copied Check] similarity=${liveCopiedScan.overallSimilarityPct}% | candidates=${liveCopiedScan.candidateSourcesEvaluated} | topSources=${liveCopiedScan.topSources.map((s) => `${s.name} (${s.url})`).join(" ; ")}`
      );
      expect(liveCopiedScan.overallSimilarityPct).toBeGreaterThanOrEqual(30);
      expect(liveCopiedScan.topSources.length).toBeGreaterThanOrEqual(1);
      expect(liveCopiedScan.topSources.some((s) => s.url && s.url.startsWith("http"))).toBe(true);

      // 2. 100% original invented anecdote -> MUST return 0% similarity (ZERO fake sources!)
      const pureOriginalText = `Yesterday evening my cousin Bao repaired an old turquoise bicycle bell behind our grandmother's pomelo garden in Vinh Long while three neighborhood kittens chased fallen dry jackfruit leaves around a rusty rainwater barrel. After tightening two crooked brass screws with a borrowed pocketknife, the bell rang loud enough to startle our sleepy ducklings near the bamboo footbridge.`;

      const liveOriginalScan = await runBrowserOpenSourceAndAiScan({
        text: pureOriginalText,
        filename: "live_original_probe.txt",
        inputSource: "paste",
        isAuthenticated: false,
        fullMode: false,
        neuralScorerOverride: null,
      });

      console.log(
        `[Live Original Check] similarity=${liveOriginalScan.overallSimilarityPct}% | candidates=${liveOriginalScan.candidateSourcesEvaluated}`
      );
      expect(liveOriginalScan.overallSimilarityPct).toBe(0);
      expect(liveOriginalScan.topSources.length).toBe(0);
    },
    45_000
  );
});
