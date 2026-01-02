# PaymentSBT 合约方法说明

## 📋 目录
1. [构造函数和修饰符](#构造函数和修饰符)
2. [私有/内部方法](#私有内部方法)
3. [支付和铸造方法](#支付和铸造方法)
4. [查询方法](#查询方法)
5. [管理方法](#管理方法)
6. [事件](#事件)

---

## 构造函数和修饰符

### `constructor()`
- **功能**: 初始化合约
- **逻辑**:
  - 设置合约 owner 为部署者
  - 初始化授权铸造者地址为 `0x572a218854da215873fF55ebBEf9D766a415527b`

### `modifier onlyAuthorizedMinter()`
- **功能**: 只允许授权铸造者调用
- **逻辑**:
  - 检查 `msg.sender == authorizedMinter`
  - 否则 revert

---

## 私有/内部方法

### `_generateRarity(uint256 seed) private pure returns (Rarity)`
- **功能**: 根据随机种子生成稀有度
- **逻辑**:
  - 计算 `random = seed % 100`
  - 如果 `random < 70`，返回 `Common`（70%概率）
  - 否则返回 `Rare`（30%概率）

### `_generateRandomSeed(uint256 tokenId) private view returns (uint256)`
- **功能**: 生成随机数种子
- **逻辑**:
  - 使用多个熵源组合生成随机数：
    - `block.timestamp`（时间戳）
    - `block.prevrandao`（随机数）
    - `block.number`（区块号）
    - `blockhash(block.number - 1)`（上一个区块哈希）
    - `msg.sender`（调用者地址）
    - `address(this)`（合约地址）
    - `tokenId`（Token ID）
    - `_tokenCounter`（计数器）
    - `tx.origin`（交易发起者）
    - `gasleft()`（剩余gas）
  - 返回 `keccak256` 哈希值

---

## 支付和铸造方法

### `makePayment(address recipient, string memory description, string memory referrer) public payable nonReentrant returns (uint256 tokenId)`
- **功能**: 付款并发放SBT（随机稀有度）
- **权限**: 任何人可调用
- **参数**:
  - `recipient`: 接收SBT的目标地址
  - `description`: 付款描述（可选，最大500字符）
  - `referrer`: 推荐码（可选，最大100字符）
- **逻辑**:
  1. 验证：`msg.value > 0`、`recipient != address(0)`、描述和推荐码长度限制
  2. 增加Token计数器，生成新的 `tokenId`
  3. 生成随机稀有度（70% Common，30% Rare）
  4. 记录付款信息到 `paymentInfo[tokenId]`
  5. 分配Token给 `recipient`（更新 `_owners`、`_balances`、`userTokens`）
  6. 记录稀有度（更新 `tokenRarity`、`tokensByRarity`、`userTokensByRarity`）
  7. 如果推荐码不为空，记录推荐关系（更新 `referrerTokens`、`referrerList`）
  8. 资金留在合约中
  9. 触发 `PaymentReceived` 和 `SBTMinted` 事件
  10. 返回 `tokenId`

### `makeBatchPayment(address[] memory recipients, uint256[] memory amounts, string[] memory descriptions, string[] memory referrers) public payable nonReentrant returns (uint256[] memory tokenIds)`
- **功能**: 批量付款并发放SBT（随机稀有度）
- **权限**: 任何人可调用
- **参数**:
  - `recipients`: 接收SBT的目标地址数组
  - `amounts`: 付款金额数组（wei）
  - `descriptions`: 付款描述数组
  - `referrers`: 推荐码数组
- **逻辑**:
  1. 验证：数组长度匹配、批量大小限制（1-50）、每个金额>0、每个接收者非零地址、推荐码长度限制
  2. 计算总金额，验证 `msg.value >= totalAmount`
  3. 循环处理每个付款：
     - 生成新的 `tokenId`
     - 生成随机稀有度
     - 记录付款信息、分配Token、记录稀有度、记录推荐关系（同 `makePayment`）
  4. 如果 `msg.value > totalAmount`，退还多余金额
  5. 返回所有 `tokenIds` 数组

### `mintRareSBT(address recipient, string memory description, string memory referrer) public payable nonReentrant onlyAuthorizedMinter returns (uint256 tokenId)`
- **功能**: 授权铸造者生成稀有SBT（固定稀有度为Rare）
- **权限**: 仅授权铸造者可调用
- **参数**: 同 `makePayment`
- **逻辑**:
  - 与 `makePayment` 基本相同，但**固定稀有度为 `Rare`**（不随机生成）
  - 需要 `onlyAuthorizedMinter` 权限

### `mintCommonSBT(address recipient, string memory description, string memory referrer) public payable nonReentrant onlyAuthorizedMinter returns (uint256 tokenId)`
- **功能**: 授权铸造者生成普通SBT（固定稀有度为Common）
- **权限**: 仅授权铸造者可调用
- **参数**: 同 `makePayment`
- **逻辑**:
  - 与 `makePayment` 基本相同，但**固定稀有度为 `Common`**（不随机生成）
  - 需要 `onlyAuthorizedMinter` 权限

---

## 查询方法

### SBT基本信息查询

#### `ownerOf(uint256 tokenId) public view returns (address)`
- **功能**: 获取Token的拥有者
- **逻辑**: 从 `_owners[tokenId]` 读取，如果不存在则 revert

#### `balanceOf(address user) public view returns (uint256)`
- **功能**: 获取用户拥有的Token数量
- **逻辑**: 返回 `_balances[user]`

#### `totalSupply() public view returns (uint256)`
- **功能**: 获取总Token数量
- **逻辑**: 返回 `_tokenCounter`

#### `exists(uint256 tokenId) public view returns (bool)`
- **功能**: 检查Token是否存在
- **逻辑**: 返回 `_owners[tokenId] != address(0)`

### 付款信息查询

#### `getPaymentInfo(uint256 tokenId) public view returns (PaymentInfo memory)`
- **功能**: 获取Token的付款信息
- **逻辑**: 验证Token存在，返回 `paymentInfo[tokenId]`

#### `getTokensByOwner(address user) public view returns (uint256[] memory)`
- **功能**: 获取用户拥有的所有Token IDs
- **逻辑**: 返回 `userTokens[user]`

#### `getSBTsByAddress(address user) public view returns (uint256[] memory tokenIds, PaymentInfo[] memory paymentInfos)`
- **功能**: 获取用户拥有的所有SBT的完整信息
- **逻辑**:
  - 获取用户的所有Token IDs
  - 循环获取每个Token的付款信息
  - 返回Token IDs数组和付款信息数组

#### `getPaymentsByRecipient(address recipient) public view returns (uint256[] memory)`
- **功能**: 获取收款地址收到的所有付款Token IDs
- **逻辑**: 返回 `recipientPayments[recipient]`

### 稀有度查询

#### `getRarity(uint256 tokenId) public view returns (Rarity)`
- **功能**: 获取Token的稀有度
- **逻辑**: 验证Token存在，返回 `tokenRarity[tokenId]`

#### `getTokensByRarity(Rarity rarity) public view returns (uint256[] memory)`
- **功能**: 获取指定稀有度的所有Token IDs
- **逻辑**: 返回 `tokensByRarity[rarity]`

#### `getTokensByOwnerAndRarity(address user, Rarity rarity) public view returns (uint256[] memory)`
- **功能**: 获取用户拥有的指定稀有度的Token IDs
- **逻辑**: 返回 `userTokensByRarity[user][rarity]`

#### `getRarityCount(Rarity rarity) public view returns (uint256)`
- **功能**: 获取指定稀有度的Token数量
- **逻辑**: 返回 `tokensByRarity[rarity].length`

#### `getRarityCountByOwner(address user, Rarity rarity) public view returns (uint256)`
- **功能**: 获取用户拥有的指定稀有度的Token数量
- **逻辑**: 返回 `userTokensByRarity[user][rarity].length`

#### `getRarityStatsByOwner(address user) public view returns (uint256 commonCount, uint256 rareCount, uint256 totalCount)`
- **功能**: 获取用户拥有的所有类别SBT的数量统计
- **逻辑**:
  - 计算Common数量、Rare数量、总数量
  - 一次性返回所有统计（比分别调用更高效）

### 推荐码查询

#### `getTokensByReferrer(string memory referrer) public view returns (uint256[] memory)`
- **功能**: 获取推荐码推荐的所有Token IDs
- **逻辑**: 返回 `referrerTokens[referrer]`

#### `getReferrerCount(string memory referrer) public view returns (uint256)`
- **功能**: 获取推荐码推荐的Token数量
- **逻辑**: 返回 `referrerTokens[referrer].length`

#### `getAllReferrers() public view returns (string[] memory)`
- **功能**: 获取所有推荐码列表
- **逻辑**: 返回 `referrerList`（所有曾经使用的推荐码）

#### `getReferrerListLength() public view returns (uint256)`
- **功能**: 获取推荐码总数
- **逻辑**: 返回 `referrerList.length`

#### `getReferrerStats() public view returns (string[] memory referrers, uint256[] memory counts)`
- **功能**: 获取推荐码统计信息（推荐码和推荐数量）
- **逻辑**:
  - 循环遍历所有推荐码
  - 返回推荐码数组和对应的推荐数量数组
  - 一次性返回所有数据，方便前端展示

### 合约状态查询

#### `getContractBalance() public view returns (uint256)`
- **功能**: 获取合约余额
- **逻辑**: 返回 `address(this).balance`

---

## 管理方法

### `withdraw(address payable to, uint256 amount) public onlyOwner nonReentrant`
- **功能**: 提取合约中的资金
- **权限**: 仅合约owner可调用
- **参数**:
  - `to`: 提取目标地址
  - `amount`: 提取金额（wei），如果为0则提取全部
- **逻辑**:
  1. 验证：`to != address(0)`、合约余额 > 0
  2. 如果 `amount == 0`，提取全部余额
  3. 否则验证 `amount <= address(this).balance`
  4. 使用 `Address.sendValue` 安全转账
  5. 触发 `Withdrawal` 事件

### `transferMinterRole(address newMinter) public onlyAuthorizedMinter`
- **功能**: 转移授权铸造者权限
- **权限**: 仅当前授权铸造者可调用
- **参数**: `newMinter` - 新的授权铸造者地址
- **逻辑**:
  1. 验证：`newMinter != address(0)`、`newMinter != authorizedMinter`
  2. 更新 `authorizedMinter = newMinter`

### `receive() external payable`
- **功能**: 接收ETH（fallback函数）
- **逻辑**: 允许合约接收ETH转账

---

## 事件

### `PaymentReceived(uint256 indexed tokenId, address indexed payer, address indexed recipient, uint256 amount, uint256 timestamp)`
- **触发时机**: 每次付款时
- **用途**: 记录付款信息

### `SBTMinted(uint256 indexed tokenId, address indexed owner, address indexed recipient, uint256 amount, Rarity rarity)`
- **触发时机**: 每次SBT铸造时
- **用途**: 记录SBT铸造信息

### `Withdrawal(address indexed to, uint256 amount, uint256 timestamp)`
- **触发时机**: 每次资金提取时
- **用途**: 记录资金提取信息

### `OwnershipTransferred(address indexed previousOwner, address indexed newOwner)` (来自 OpenZeppelin Ownable)
- **触发时机**: 合约所有权转移时
- **用途**: 记录所有权变更

---

## 📊 方法统计

- **总方法数**: 30+
- **支付/铸造方法**: 4个（`makePayment`, `makeBatchPayment`, `mintRareSBT`, `mintCommonSBT`）
- **查询方法**: 20+个
- **管理方法**: 2个（`withdraw`, `transferMinterRole`）
- **私有方法**: 2个（`_generateRarity`, `_generateRandomSeed`）

---

## 🔐 权限说明

- **公开方法**: 任何人都可以调用（如 `makePayment`, 查询方法）
- **onlyOwner**: 仅合约owner可调用（如 `withdraw`）
- **onlyAuthorizedMinter**: 仅授权铸造者可调用（如 `mintRareSBT`, `mintCommonSBT`, `transferMinterRole`）

---

## 💡 重要特性

1. **SBT不可转移**: 通过 `_owners` 映射管理，但没有实现 `transfer` 方法
2. **资金管理**: 所有付款资金存储在合约中，只有owner可以提取
3. **稀有度系统**: 
   - 普通方法使用随机生成（70% Common, 30% Rare）
   - 授权方法可以指定稀有度
4. **推荐系统**: 支持推荐码追踪，可以查询推荐关系
5. **批量操作**: 支持批量付款，提高效率
6. **安全保护**: 使用 OpenZeppelin 的 `ReentrancyGuard` 防止重入攻击

