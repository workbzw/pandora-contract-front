import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

async function main() {
  const networkName = process.argv[2] || "bscTestnet";
  const contractAddress = process.argv[3] || "0x01B659f7D7Db053e173aB6B9326389037a9E5ad7";
  const userAddress = process.argv[4] || "0x74cC09316deab81EE874839e1DA9E84Ec066369C";
  
  const network = config.networks[networkName];
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置`);
    return;
  }

  const provider = new ethers.JsonRpcProvider(network.url);
  const contract = new ethers.Contract(contractAddress, PaymentSBT_ABI, provider);

  try {
    console.log(`\n📊 用户 Token 查询`);
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`用户地址: ${userAddress}`);
    console.log("=".repeat(60));
    
    const tokenIds = await contract.getTokensByOwner(userAddress);
    const balance = await contract.balanceOf(userAddress);
    
    console.log(`\n余额: ${balance}`);
    console.log(`Token ID 数量: ${tokenIds.length}`);
    console.log(`\nToken ID 列表:`);
    tokenIds.forEach((id: bigint, index: number) => {
      console.log(`  ${index + 1}. Token ID: ${id.toString()}`);
    });
    
    // 检查是否都是奇数
    const allOdd = tokenIds.every((id: bigint) => Number(id) % 2 === 1);
    const allEven = tokenIds.every((id: bigint) => Number(id) % 2 === 0);
    
    if (allOdd) {
      console.log(`\n⚠️  所有 Token ID 都是奇数`);
    } else if (allEven) {
      console.log(`\n⚠️  所有 Token ID 都是偶数`);
    } else {
      console.log(`\n✅ Token ID 包含奇数和偶数`);
    }
    
  } catch (error: any) {
    console.error("❌ 查询失败:", error.message);
  }
}

main().catch(console.error);
