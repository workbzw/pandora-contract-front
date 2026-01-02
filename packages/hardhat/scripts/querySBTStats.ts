import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

// 读取 ABI 文件（从项目根目录）
const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

/**
 * 查询 SBT 合约统计信息
 * 
 * 使用方法:
 *   npx hardhat run scripts/querySBTStats.ts --network bscTestnet
 * 
 * 或者指定合约地址:
 *   npx hardhat run scripts/querySBTStats.ts --network bscTestnet 0xYourContractAddress
 */
async function main() {
  // 获取网络配置
  const networkName = process.argv[2] || "bscTestnet";
  const network = config.networks[networkName];
  
  // 尝试从命令行参数获取合约地址
  let PAYMENT_SBT_ADDRESS: string;
  
  // 检查是否有命令行参数（跳过 --network 参数）
  const addressArg = process.argv.find((arg, index) => 
    index > 0 && 
    process.argv[index - 1] !== "--network" && 
    arg.startsWith("0x") && 
    arg.length === 42
  );
  
  if (addressArg) {
    PAYMENT_SBT_ADDRESS = addressArg;
    console.log(`📌 使用命令行指定的合约地址: ${PAYMENT_SBT_ADDRESS}`);
  } else {
    // 尝试从 deployedContracts 读取
    try {
      const deployedContractsPath = path.join(__dirname, "../../nextjs/contracts/deployedContracts.ts");
      const deployedContractsContent = fs.readFileSync(deployedContractsPath, "utf-8");
      const addressMatch = deployedContractsContent.match(/97:\s*{[^}]*PaymentSBT:\s*{[^}]*address:\s*"([^"]+)"/s);
      
      if (addressMatch && addressMatch[1]) {
        PAYMENT_SBT_ADDRESS = addressMatch[1];
        console.log(`📌 从 deployedContracts.ts 读取的合约地址: ${PAYMENT_SBT_ADDRESS}`);
      } else {
        // 尝试从部署文件读取
        const deploymentPath = path.join(__dirname, "../deployments/bscTestnet/PaymentSBT.json");
        if (fs.existsSync(deploymentPath)) {
          const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf-8"));
          PAYMENT_SBT_ADDRESS = deployment.address;
          console.log(`📌 从部署文件读取的合约地址: ${PAYMENT_SBT_ADDRESS}`);
        } else {
          console.error("❌ 无法找到合约地址，请提供合约地址作为参数");
          return;
        }
      }
    } catch (error) {
      console.error("❌ 无法读取合约地址，请提供合约地址作为参数");
      return;
    }
  }
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置或无效`);
    return;
  }

  console.log(`\n📡 连接到网络: ${networkName}`);
  console.log(`📍 RPC URL: ${network.url}`);
  console.log(`📄 合约地址: ${PAYMENT_SBT_ADDRESS}\n`);

  // 创建 provider
  const provider = new ethers.JsonRpcProvider(network.url);
  
  // 创建合约实例
  const contract = new ethers.Contract(PAYMENT_SBT_ADDRESS, PaymentSBT_ABI, provider);

  try {
    console.log("=".repeat(80));
    console.log("📊 SBT 合约统计信息");
    console.log("=".repeat(80));
    
    // 1. 查询总供应量
    const totalSupply = await contract.totalSupply();
    console.log(`\n1️⃣  总 SBT 数量: ${totalSupply.toString()}`);
    
    // 2. 查询合约余额
    const contractBalance = await contract.getContractBalance();
    console.log(`2️⃣  合约余额: ${ethers.formatEther(contractBalance)} BNB`);
    
    // 3. 查询授权铸造者地址
    const authorizedMinter = await contract.authorizedMinter();
    console.log(`3️⃣  授权铸造者: ${authorizedMinter}`);
    
    // 4. 查询授权提取者地址
    const authorizedWithdrawer = await contract.authorizedWithdrawer();
    console.log(`4️⃣  授权提取者: ${authorizedWithdrawer}`);
    
    // 5. 查询稀有度统计
    console.log(`\n5️⃣  稀有度分布:`);
    
    // 查询 N 级数量
    const nCount = await contract.getRarityCount(0); // N = 0
    console.log(`   N级 (普通): ${nCount.toString()}`);
    
    // 查询 R 级数量
    const rCount = await contract.getRarityCount(1); // R = 1
    console.log(`   R级 (稀有): ${rCount.toString()}`);
    
    // 查询 S 级数量
    const sCount = await contract.getRarityCount(2); // S = 2
    console.log(`   S级 (超稀有): ${sCount.toString()}`);
    
    // 计算百分比
    if (totalSupply > 0n) {
      const nPercent = (Number(nCount) / Number(totalSupply) * 100).toFixed(2);
      const rPercent = (Number(rCount) / Number(totalSupply) * 100).toFixed(2);
      const sPercent = (Number(sCount) / Number(totalSupply) * 100).toFixed(2);
      console.log(`\n   分布比例:`);
      console.log(`   N级: ${nPercent}%`);
      console.log(`   R级: ${rPercent}%`);
      console.log(`   S级: ${sPercent}%`);
    }
    
    // 6. 查询推荐码统计
    const referrerListLength = await contract.getReferrerListLength();
    console.log(`\n6️⃣  推荐码总数: ${referrerListLength.toString()}`);
    
    if (referrerListLength > 0) {
      const [referrers, counts] = await contract.getReferrerStats();
      
      // 过滤空字符串
      const validReferrers: string[] = [];
      const validCounts: bigint[] = [];
      
      for (let i = 0; i < referrers.length; i++) {
        if (referrers[i] && referrers[i].trim() !== "") {
          validReferrers.push(referrers[i]);
          validCounts.push(counts[i]);
        }
      }
      
      if (validReferrers.length > 0) {
        console.log(`\n   推荐码详细信息 (共 ${validReferrers.length} 个有效推荐码):`);
        console.log(`   ${"-".repeat(60)}`);
        
        // 按推荐数量排序（降序）
        const sorted = validReferrers.map((ref, idx) => ({
          referrer: ref,
          count: validCounts[idx]
        })).sort((a, b) => {
          if (a.count > b.count) return -1;
          if (a.count < b.count) return 1;
          return 0;
        });
        
        // 显示前 10 个
        const displayCount = Math.min(sorted.length, 10);
        for (let i = 0; i < displayCount; i++) {
          console.log(`   ${i + 1}. "${sorted[i].referrer}" → ${sorted[i].count.toString()} 个 SBT`);
        }
        
        if (sorted.length > 10) {
          console.log(`   ... 还有 ${sorted.length - 10} 个推荐码未显示`);
        }
      } else {
        console.log(`   (所有推荐码都为空字符串)`);
      }
    }
    
    // 7. 查询最近的 SBT（如果有）
    if (totalSupply > 0n) {
      console.log(`\n7️⃣  最近的 SBT (最多显示 5 个):`);
      console.log(`   ${"-".repeat(60)}`);
      
      const displayCount = Math.min(Number(totalSupply), 5);
      for (let i = Number(totalSupply); i > Number(totalSupply) - displayCount; i--) {
        try {
          const tokenId = BigInt(i);
          const exists = await contract.exists(tokenId);
          if (!exists) continue;
          
          const owner = await contract.ownerOf(tokenId);
          const paymentInfo = await contract.getPaymentInfo(tokenId);
          
          // 稀有度映射
          const rarityMap = ["N级", "R级", "S级"];
          const rarity = rarityMap[Number(paymentInfo.rarity)] || "未知";
          
          const amountInEth = ethers.formatEther(paymentInfo.amount);
          const timestamp = new Date(Number(paymentInfo.timestamp) * 1000).toLocaleString("zh-CN");
          
          console.log(`\n   Token ID: ${tokenId.toString()}`);
          console.log(`   拥有者: ${owner}`);
          console.log(`   金额: ${amountInEth} BNB`);
          console.log(`   稀有度: ${rarity}`);
          console.log(`   推荐码: ${paymentInfo.referrer || "(无)"}`);
          console.log(`   时间: ${timestamp}`);
        } catch (error: any) {
          console.log(`   Token ID ${i}: 查询失败 - ${error.message}`);
        }
      }
    }
    
    console.log("\n" + "=".repeat(80));
    console.log("✅ 查询完成");
    console.log("=".repeat(80) + "\n");
    
  } catch (error: any) {
    console.error("\n❌ 查询失败:");
    console.error(`错误信息: ${error.message}`);
    if (error.data) {
      console.error(`错误数据: ${error.data}`);
    }
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });

