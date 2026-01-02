import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

async function main() {
  const networkName = process.argv[2] || "bscTestnet";
  const contractAddress = process.argv[3] || "0x45fC72de5Eb560Da642b59Df865322ca5286ae17";
  const network = config.networks[networkName];
  
  if (!network || !("url" in network)) {
    console.error(`❌ 网络 ${networkName} 未配置`);
    return;
  }

  const provider = new ethers.JsonRpcProvider(network.url);
  const contract = new ethers.Contract(contractAddress, PaymentSBT_ABI, provider);

  try {
    const authorizedMinter = await contract.authorizedMinter();
    const authorizedWithdrawer = await contract.authorizedWithdrawer();
    
    console.log("\n📋 PaymentSBT 合约授权地址信息");
    console.log("=".repeat(60));
    console.log(`合约地址: ${contractAddress}`);
    console.log(`授权铸造者: ${authorizedMinter}`);
    console.log(`授权提取者: ${authorizedWithdrawer}`);
    console.log("=".repeat(60));
    console.log("\n💡 提示：");
    console.log("Agent 后端必须使用授权铸造者地址来调用 mintNSBT/mintRSBT/mintSSBT 方法");
    console.log("如果 Agent 后端使用其他地址，需要先调用 transferMinterRole 转移权限\n");
  } catch (error: any) {
    console.error("❌ 查询失败:", error.message);
  }
}

main().catch(console.error);
