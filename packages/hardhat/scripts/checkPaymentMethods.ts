import { ethers } from "hardhat";
import { config } from "hardhat";
import * as fs from "fs";
import * as path from "path";

const abiPath = path.join(__dirname, "../../../PAYMENT_SBT_ABI.json");
const PaymentSBT_ABI = JSON.parse(fs.readFileSync(abiPath, "utf-8"));

async function main() {
  console.log("\n📊 PaymentSBT 合约方法分析");
  console.log("=".repeat(60));
  
  // 查找所有会发放SBT的方法
  const mintMethods = PaymentSBT_ABI.filter((item: any) => 
    item.type === "function" && 
    (item.name === "makePayment" || 
     item.name === "makeBatchPayment" ||
     item.name === "mintNSBT" ||
     item.name === "mintRSBT" ||
     item.name === "mintSSBT")
  );
  
  console.log("\n会发放 SBT 的方法:");
  mintMethods.forEach((method: any) => {
    console.log(`\n${method.name}:`);
    console.log(`  参数: ${method.inputs.map((i: any) => `${i.name}: ${i.type}`).join(", ")}`);
    console.log(`  返回值: ${method.outputs.map((o: any) => o.type).join(", ")}`);
    console.log(`  状态可变性: ${method.stateMutability}`);
  });
  
  console.log("\n" + "=".repeat(60));
  console.log("\n💡 说明:");
  console.log("1. makePayment: 用户直接调用，随机稀有度");
  console.log("2. makeBatchPayment: 批量支付，随机稀有度");
  console.log("3. mintNSBT: 授权铸造者调用，固定N级");
  console.log("4. mintRSBT: 授权铸造者调用，固定R级");
  console.log("5. mintSSBT: 授权铸造者调用，固定S级");
  console.log("\n⚠️  注意：每个方法调用都会发放一个SBT，不会重复发放");
}

main().catch(console.error);
